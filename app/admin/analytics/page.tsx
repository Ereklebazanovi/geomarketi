"use client";

import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, BarChart3, Loader2, Minus } from "lucide-react";
import { EmptyState, FilterTabs, PageHeader } from "@/components/admin/AdminUi";
import TrendChart from "@/components/admin/TrendChart";
import { useAuth } from "@/lib/auth-context";
import {
  percentChange,
  type AnalyticsResponse,
  type CompareMode,
  type Granularity,
  type Outcome,
} from "@/lib/sales-analytics";

/**
 * ანალიტიკის პანელი — შეთავაზების §3:
 * დინამიკა (დღე/კვირა/თვე), თარიღის ფილტრი, წინა პერიოდთან შედარება %-ით,
 * პოპულარული პროდუქტები, რეგიონები.
 *
 * დამატებით (2026-10-02): მოთხოვნები („მოითხოვე შეთავაზება"), შეკვეთების
 * შედეგი (რა დაიკარგა და სად) და შედარება შარშანდელ იმავე პერიოდთან.
 *
 * ⚠ ეკრანი არაფერს ითვლის — ციფრები `GET /api/admin/analytics`-იდან მოდის,
 * ის კი `lib/sales-analytics.ts`-ს იყენებს. „რა არის გაყიდვა" მხოლოდ იქ
 * წყდება; გვერდის ბოლოს იგივე განმარტება ადამიანის ენაზე წერია, რომ
 * ციფრი ზურაბისთვის გასაგები და გადამოწმებადი იყოს.
 */

type Preset = "7d" | "30d" | "90d" | "month" | "lastMonth" | "year";

const PRESETS: Array<{ key: Preset; label: string }> = [
  { key: "7d", label: "7 დღე" },
  { key: "30d", label: "30 დღე" },
  { key: "90d", label: "90 დღე" },
  { key: "month", label: "ეს თვე" },
  { key: "lastMonth", label: "წინა თვე" },
  { key: "year", label: "ეს წელი" },
];

function localDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function presetRange(preset: Preset, now = new Date()): { from: string; to: string } {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const today = localDay(now);

  switch (preset) {
    case "7d":
      return { from: localDay(new Date(y, m, d - 6)), to: today };
    case "30d":
      return { from: localDay(new Date(y, m, d - 29)), to: today };
    case "90d":
      return { from: localDay(new Date(y, m, d - 89)), to: today };
    case "month":
      return { from: localDay(new Date(y, m, 1)), to: today };
    case "lastMonth":
      return { from: localDay(new Date(y, m - 1, 1)), to: localDay(new Date(y, m, 0)) };
    case "year":
      return { from: localDay(new Date(y, 0, 1)), to: today };
  }
}

const GRANULARITY_TABS: Array<{ key: Granularity; label: string }> = [
  { key: "day", label: "დღე" },
  { key: "week", label: "კვირა" },
  { key: "month", label: "თვე" },
];

const COMPARE_TABS: Array<{ key: CompareMode; label: string }> = [
  { key: "previous", label: "წინა პერიოდი" },
  { key: "year", label: "შარშან" },
];

/** რეჟიმზე დამოკიდებული წარწერები — ერთ ადგილას, რომ ყველგან ერთნაირად ეწეროს */
const COMPARE_TEXT: Record<CompareMode, { vs: string; none: string; legend: string }> = {
  previous: { vs: "წინა პერიოდთან", none: "წინა პერიოდში არ იყო", legend: "წინა პერიოდი" },
  year: { vs: "შარშანდელთან", none: "შარშან არ იყო", legend: "შარშან" },
};

/**
 * შეკვეთის შედეგის ფერი.
 *
 * ⚠ აქ ფერი **მნიშვნელობას** ატარებს (კარგი / ცუდი), ამიტომ სტატუსის
 * ტოკენებია და არა კატეგორიული ფერები. ყოველთვის წარწერით და ციფრით
 * ჩანს — ფერი მარტო არაფერს ამბობს.
 */
const OUTCOME_FILL: Record<Outcome, string> = {
  sold: "bg-success",
  open: "bg-ink/50",
  cancelled: "bg-warning",
  declined: "bg-danger",
  abandoned: "bg-border-strong",
};

function formatGel(value: number): string {
  return `${value.toLocaleString("ka-GE", { maximumFractionDigits: 2 })} ₾`;
}

function formatCount(value: number): string {
  return value.toLocaleString("ka-GE");
}

function formatPercent(share: number): string {
  return `${Math.round(share * 1000) / 10}%`;
}

function formatDay(key: string): string {
  const [y, m, d] = key.split("-");
  return `${d}.${m}.${y}`;
}

export default function AdminAnalyticsPage() {
  const { getIdToken } = useAuth();

  const [range, setRange] = useState(() => presetRange("30d"));
  /** `null` — სერვერი თავად ირჩევს პერიოდის სიგრძის მიხედვით */
  const [granularity, setGranularity] = useState<Granularity | null>(null);
  const [compare, setCompare] = useState<CompareMode>("previous");
  const [report, setReport] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        const token = await getIdToken();
        if (!token) {
          if (!cancelled) setError("სესია ამოიწურა — შედი თავიდან.");
          return;
        }

        const query = new URLSearchParams({
          ...range,
          compare,
          ...(granularity ? { granularity } : {}),
        });
        const res = await fetch(`/api/admin/analytics?${query}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;

        if (!res.ok) {
          setError(data?.error ?? "ანალიტიკა ვერ ჩაიტვირთა.");
          return;
        }
        setReport(data as AnalyticsResponse);
      } catch {
        if (!cancelled) setError("ანალიტიკა ვერ ჩაიტვირთა.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [range, granularity, compare, getIdToken]);

  const activePreset = PRESETS.find((p) => {
    const r = presetRange(p.key);
    return r.from === range.from && r.to === range.to;
  })?.key;

  /*
    ⚠ წარწერები **მიღებული** ანგარიშის რეჟიმიდან და არა გადამრთველიდან:
    ჩატვირთვისას ძველი ციფრები ჩანს და მათ ძველივე წარწერა უნდა ახლდეს.
  */
  const mode = report?.compare.mode ?? compare;
  const text = COMPARE_TEXT[mode];
  const current = report?.totals.current;
  const previous = report?.totals.previous;
  const nothing =
    report &&
    current!.incoming === 0 &&
    previous!.incoming === 0 &&
    current!.leads === 0 &&
    previous!.leads === 0;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="ანალიტიკა"
        description="გაყიდვები, მოთხოვნები, პროდუქტები და რეგიონები არჩეულ პერიოდში — წინა პერიოდთან ან შარშანდელთან შედარებით."
      />

      {/* ── ფილტრები: ერთ ბლოკში, ყველაფრის თავზე ── */}
      <div className="mb-5 rounded-md border border-border bg-surface p-3 shadow-card">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setRange(presetRange(p.key));
                  setGranularity(null);
                }}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  activePreset === p.key
                    ? "border-accent bg-accent-soft text-accent-hover"
                    : "border-border text-muted hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            ))}
            <span className="mx-1 hidden h-5 w-px bg-border sm:block" />
            {/* ორი თარიღი ერთად იშლება — მობილურზე „—" ცალკე ხაზზე არ რჩება */}
            <span className="inline-flex items-center gap-1.5">
              <input
                type="date"
                value={range.from}
                max={range.to}
                onChange={(e) => e.target.value && setRange({ ...range, from: e.target.value })}
                aria-label="დან"
                className="rounded-sm border border-border bg-surface px-2 py-1 text-xs text-ink outline-none focus:border-accent"
              />
              <span className="text-xs text-muted">—</span>
              <input
                type="date"
                value={range.to}
                min={range.from}
                onChange={(e) => e.target.value && setRange({ ...range, to: e.target.value })}
                aria-label="მდე"
                className="rounded-sm border border-border bg-surface px-2 py-1 text-xs text-ink outline-none focus:border-accent"
              />
            </span>
          </div>

          {/* ⚠ ორივე გადამრთველს წარწერა აქვს — მის გარეშე „დღე/კვირა/თვე" და
              „წინა პერიოდი/შარშან" ერთნაირ ღილაკებად იკითხებოდა */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-2">
              <span className="text-2xs text-muted">ჭრილი</span>
              <FilterTabs
                tabs={GRANULARITY_TABS}
                value={granularity ?? report?.granularity ?? null}
                onChange={setGranularity}
              />
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="text-2xs text-muted">შედარება</span>
              <FilterTabs tabs={COMPARE_TABS} value={compare} onChange={setCompare} />
            </span>
          </div>
        </div>

        {report && (
          <p className="mt-2 border-t border-border pt-2 text-2xs text-muted">
            პერიოდი {formatDay(report.range.from)} — {formatDay(report.range.to)} · შედარება{" "}
            {formatDay(report.compare.from)} — {formatDay(report.compare.to)}
          </p>
        )}
      </div>

      {error && (
        <p className="mb-4 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {!report ? (
        <div className="flex justify-center py-24">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      ) : nothing ? (
        /* ნულებით სავსე ცხრილებს ცარიელი მდგომარეობა სჯობს — ის მიზეზსაც ამბობს */
        <div className={loading ? "opacity-60" : ""}>
          <EmptyState
            icon={BarChart3}
            title="ამ პერიოდში არც შეკვეთა ყოფილა და არც მოთხოვნა"
            hint="აირჩიე უფრო გრძელი პერიოდი, მაგალითად „ეს წელი“."
          />
        </div>
      ) : (
        /* ⚠ ხელახალი ჩატვირთვისას ძველი სურათი რჩება, მკრთალად — ცარიელი ეკრანი და ხტუნაობა არ ჩანს */
        <div className={`space-y-4 transition-opacity ${loading ? "opacity-60" : ""}`}>
          {/* ── მაჩვენებლები ── */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <StatTile
              label="გაყიდვები"
              value={formatGel(current!.revenue)}
              current={current!.revenue}
              previous={previous!.revenue}
              text={text}
            />
            <StatTile
              label="გაყიდული შეკვეთები"
              value={formatCount(current!.sales)}
              current={current!.sales}
              previous={previous!.sales}
              text={text}
            />
            <StatTile
              label="საშუალო შეკვეთა"
              value={formatGel(current!.averageOrder)}
              current={current!.averageOrder}
              previous={previous!.averageOrder}
              text={text}
            />
            <StatTile
              label="შემოსული შეკვეთები"
              value={formatCount(current!.incoming)}
              current={current!.incoming}
              previous={previous!.incoming}
              text={text}
            />
            <StatTile
              label="მოთხოვნები"
              value={formatCount(current!.leads)}
              current={current!.leads}
              previous={previous!.leads}
              text={text}
              note={
                current!.leads > 0
                  ? `${formatPercent(current!.leadsDone / current!.leads)} დამუშავებული`
                  : undefined
              }
            />
          </div>

          {/* ── გაყიდვები დროში ── */}
          <Card title="გაყიდვები დროში">
            <TrendChart
              points={report.series.map((p) => ({
                key: p.key,
                label: p.label,
                value: p.revenue,
                previous: p.previousRevenue,
                detail: `${p.sales} გაყიდვა`,
              }))}
              format={formatGel}
              currentLabel="ეს პერიოდი"
              previousLabel={text.legend}
              valueHeader="გაყიდვები"
              ariaLabel="გაყიდვები დროში"
            />
          </Card>

          {/* ── რით დამთავრდა შეკვეთები ── */}
          <Card
            title="შეკვეთების შედეგი"
            subtitle={
              current!.incoming > 0
                ? `რით დამთავრდა პერიოდში შემოსული ${formatCount(current!.incoming)} შეკვეთა`
                : undefined
            }
          >
            {current!.incoming === 0 ? (
              <p className="py-6 text-center text-sm text-muted">ამ პერიოდში შეკვეთა არ შემოსულა.</p>
            ) : (
              <Outcomes outcomes={report.outcomes} />
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-5">
            {/* ── გაყიდული პროდუქტები ── */}
            <div className="lg:col-span-3">
              <Card title="პოპულარული პროდუქტები">
                {report.topProducts.length === 0 ? (
                  <Nothing text="ამ პერიოდში გაყიდვა არ არის." />
                ) : (
                  <table className="w-full text-sm">
                    <thead className="text-left text-2xs text-muted">
                      <tr>
                        <th className="w-8 py-2 font-medium">#</th>
                        <th className="py-2 font-medium">პროდუქტი</th>
                        <th className="hidden py-2 text-right font-medium sm:table-cell">ცალი</th>
                        <th className="py-2 text-right font-medium">თანხა</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {report.topProducts.map((p, i) => (
                        <tr key={p.productId}>
                          <td className="py-2.5 align-top text-muted tabular-nums">{i + 1}</td>
                          <td className="py-2.5 pr-3">
                            <p className="line-clamp-2 text-ink">{p.title}</p>
                            {/* მობილურზე რაოდენობა აქ ჩანს — ცალკე სვეტი თანხას ეკვროდა */}
                            <p className="text-2xs text-muted sm:hidden">{p.qty} ცალი</p>
                            <ShareBar share={p.share} />
                          </td>
                          <td className="hidden py-2.5 text-right align-top text-body tabular-nums sm:table-cell">
                            {p.qty}
                          </td>
                          <td className="py-2.5 text-right align-top tabular-nums">
                            <p className="font-medium text-ink">{formatGel(p.revenue)}</p>
                            <p className="text-2xs text-muted">{formatPercent(p.share)}</p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>
            </div>

            <div className="space-y-4 lg:col-span-2">
              {/* ── რეგიონები ── */}
              <Card title="რეგიონები">
                {report.regions.length === 0 ? (
                  <Nothing text="ამ პერიოდში გაყიდვა არ არის." />
                ) : (
                  <ul className="space-y-3">
                    {report.regions.map((r) => (
                      <ShareRow
                        key={r.region || "none"}
                        label={r.label}
                        share={r.share}
                        value={formatGel(r.revenue)}
                        detail={`${r.sales} გაყიდვა`}
                      />
                    ))}
                  </ul>
                )}
              </Card>

              {/* ── გადახდის მეთოდები ── */}
              <Card title="გადახდის მეთოდი">
                {report.methods.length === 0 ? (
                  <Nothing text="ამ პერიოდში გაყიდვა არ არის." />
                ) : (
                  <ul className="space-y-3">
                    {report.methods.map((m) => (
                      <ShareRow
                        key={m.method}
                        label={m.label}
                        share={m.share}
                        value={formatGel(m.revenue)}
                        detail={`${m.sales} გაყიდვა`}
                      />
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>

          {/* ── მოთხოვნები ── */}
          <div className="grid gap-4 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <Card title="მოთხოვნები დროში" subtitle="„მოითხოვე შეთავაზება“ — ონლაინ არასაყიდი პროდუქტები">
                <TrendChart
                  points={report.leadSeries.map((p) => ({
                    key: p.key,
                    label: p.label,
                    value: p.count,
                    previous: p.previousCount,
                  }))}
                  format={(v) => `${formatCount(v)} მოთხოვნა`}
                  currentLabel="ეს პერიოდი"
                  previousLabel={text.legend}
                  valueHeader="მოთხოვნები"
                  ariaLabel="მოთხოვნები დროში"
                  integer
                  height={200}
                />
              </Card>
            </div>

            <div className="lg:col-span-2">
              <Card title="ყველაზე მოთხოვნადი">
                {report.topRequested.length === 0 ? (
                  <Nothing text="ამ პერიოდში მოთხოვნა არ არის." />
                ) : (
                  <ul className="space-y-3">
                    {report.topRequested.map((r) => (
                      <ShareRow
                        key={r.productId || r.title}
                        label={r.title}
                        share={r.share}
                        value={`${formatCount(r.count)} მოთხოვნა`}
                      />
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>

          {/* ── როგორ ითვლება ── */}
          <p className="rounded-md bg-surface-alt px-4 py-3 text-xs leading-relaxed text-muted">
            <span className="font-medium text-body">როგორ ითვლება.</span> გაყიდვაა განვადება, რომელზეც
            ბანკმა თანხა დაადასტურა, ან კურიერთან გადახდის შეკვეთა, რომელიც დასრულებულად მოინიშნა.
            გაუქმებული და მიტოვებული არ ითვლება. თანხა — საქონლის ღირებულება მიწოდების გარეშე. თარიღი —
            შეკვეთის ან მოთხოვნის დღე. „შემოსული შეკვეთები“ — ყველა, რაც პერიოდში გაფორმდა, სტატუსის
            მიუხედავად. „ბანკის უარი“ — განვადება, რომელიც ბანკმა არ დაამტკიცა; „მიტოვებული“ — მყიდველმა
            ბანკის ფორმა არ დაასრულა. „შარშან“ — იგივე თარიღები წინა წელს.
          </p>
        </div>
      )}
    </div>
  );
}

// ── ნაწილები ──

function Card({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-border bg-surface p-4 shadow-card sm:p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

/**
 * მაჩვენებელი შედარების პერიოდთან.
 *
 * ⚠ ისარი და ნიშანი ყოველთვის ტექსტთან ერთადაა — ფერი მარტო არაფერს
 * ამბობს. ხუთივე მაჩვენებელზე ზრდა კარგია, ამიტომ მწვანე = ზრდა.
 */
function StatTile({
  label,
  value,
  current,
  previous,
  text,
  note,
}: {
  label: string;
  value: string;
  current: number;
  previous: number;
  text: { vs: string; none: string };
  note?: string;
}) {
  const change = percentChange(current, previous);
  const Icon = change === null || change === 0 ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  const tone =
    change === null || change === 0 ? "text-muted" : change > 0 ? "text-success-strong" : "text-danger";

  return (
    <div className="rounded-md border border-border bg-surface p-4 shadow-card">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold text-ink sm:text-2xl">{value}</p>
      <p className={`mt-1 flex items-start gap-1 text-xs font-medium ${tone}`}>
        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {change === null
          ? previous === 0 && current > 0
            ? text.none
            : `${text.vs} უცვლელი`
          : `${change > 0 ? "+" : ""}${change}% ${text.vs}`}
      </p>
      {note && <p className="mt-1 text-2xs text-muted">{note}</p>}
    </div>
  );
}

/**
 * შეკვეთების შედეგი: ერთი ზოლი (ნაწილი-მთელიდან) + ლეგენდა ციფრებით.
 *
 * ⚠ ზოლის ნაწილებს შორის 2px ღიობია და არა საზღვარი. ნულოვანი კატეგორია
 * ზოლზე არ იხატება, ლეგენდაში კი რჩება („0") — ასე ჩანს, რომ ის
 * ითვლებოდა და უბრალოდ არ მომხდარა.
 */
function Outcomes({ outcomes }: { outcomes: AnalyticsResponse["outcomes"] }) {
  return (
    <div>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full bg-surface-alt">
        {outcomes
          .filter((o) => o.count > 0)
          .map((o) => (
            <div
              key={o.key}
              className={`h-full first:rounded-l-full last:rounded-r-full ${OUTCOME_FILL[o.key]}`}
              style={{ width: `${o.share * 100}%` }}
              title={`${o.label}: ${o.count}`}
            />
          ))}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
        {outcomes.map((o) => (
          <li key={o.key} className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <span className={`h-2 w-2 shrink-0 rounded-full ${OUTCOME_FILL[o.key]}`} />
              {o.label}
            </p>
            <p className="mt-0.5 text-sm text-ink">
              <span className="font-semibold tabular-nums">{formatCount(o.count)}</span>
              <span className="ml-1.5 text-xs text-muted">{formatPercent(o.share)}</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ShareBar({ share }: { share: number }) {
  return (
    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-alt">
      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(2, share * 100)}%` }} />
    </div>
  );
}

function ShareRow({
  label,
  share,
  value,
  detail,
}: {
  label: string;
  share: number;
  value: string;
  detail?: string;
}) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-ink">{label}</span>
        <span className="shrink-0 font-medium text-ink tabular-nums">{value}</span>
      </div>
      <ShareBar share={share} />
      <p className="mt-1 text-2xs text-muted">
        {detail ? `${detail} · ` : ""}
        {formatPercent(share)}
      </p>
    </li>
  );
}

function Nothing({ text }: { text: string }) {
  return <p className="py-6 text-center text-sm text-muted">{text}</p>;
}
