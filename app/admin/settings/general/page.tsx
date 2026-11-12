"use client";

import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { Check, Loader2, Save } from "lucide-react";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { revalidatePublicPages } from "@/lib/admin-api";
import { toLocalizedString } from "@/lib/i18n";
import { messengerPageId } from "@/lib/messenger";
import LocalizedField from "@/components/admin/LocalizedField";
import type { LocalizedString, SiteSettings } from "@/types";

const EMPTY: LocalizedString = { ka: "", en: "", ru: "" };

const BLANK: SiteSettings = {
  phonePrimary: "",
  phoneWhatsapp: "",
  phoneViber: "",
  messengerPage: "",
  installmentEmail: true,
  email: "",
  address: EMPTY,
  workingHours: EMPTY,
  footerDescription: EMPTY,
  facebook: "",
  instagram: "",
  tiktok: "",
  youtube: "",
};

/**
 * საიტის პარამეტრები.
 *
 * §10.9: ეს გვერდი ერთადერთი ადგილია, საიდანაც ტელეფონი, ელფოსტა და
 * მისამართი საიტზე ხვდება — კოდში არსად წერია.
 */
export default function AdminGeneralSettingsPage() {
  const [form, setForm] = useState<SiteSettings>(BLANK);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const { getIdToken } = useAuth();

  useEffect(() => {
    getDoc(doc(db, "settings", "general"))
      .then((snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setForm({
          phonePrimary: d.phonePrimary ?? "",
          phoneWhatsapp: d.phoneWhatsapp ?? "",
          phoneViber: d.phoneViber ?? "",
          messengerPage: d.messengerPage ?? "",
          installmentEmail: d.installmentEmail !== false,
          email: d.email ?? "",
          address: toLocalizedString(d.address),
          workingHours: toLocalizedString(d.workingHours),
          footerDescription: toLocalizedString(d.footerDescription),
          facebook: d.facebook ?? "",
          instagram: d.instagram ?? "",
          tiktok: d.tiktok ?? "",
          youtube: d.youtube ?? "",
        });
      })
      .catch(() => setError("პარამეტრები ვერ ჩაიტვირთა"))
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      await setDoc(doc(db, "settings", "general"), form, { merge: true });
      await revalidatePublicPages(getIdToken, "all");
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("შენახვა ვერ მოხერხდა");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      </div>
    );
  }

  const inputClass =
    "w-full rounded-sm border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition-colors focus:border-accent";

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl space-y-6 pb-24">
      <header>
        <h1 className="text-xl font-semibold text-ink">საიტის პარამეტრები</h1>
        <p className="mt-1 text-sm text-muted">
          ეს მონაცემები ჩანს navbar-ში, ფუთერში, კონტაქტის გვერდზე და პროდუქტის ღილაკებზე
        </p>
      </header>

      <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">კონტაქტი</h2>

        <div>
          <label htmlFor="phone" className="mb-1.5 block text-sm font-medium text-ink">
            ძირითადი ტელეფონი
          </label>
          <input
            id="phone"
            type="tel"
            value={form.phonePrimary}
            onChange={(e) => setForm({ ...form, phonePrimary: e.target.value })}
            placeholder="+995 5XX XX XX XX"
            className={inputClass}
          />
          <p className="mt-1 text-xs text-muted">ასე დაინახავს მომხმარებელი</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="wa" className="mb-1.5 block text-sm font-medium text-ink">
              WhatsApp
            </label>
            <input
              id="wa"
              type="text"
              inputMode="numeric"
              value={form.phoneWhatsapp}
              onChange={(e) => setForm({ ...form, phoneWhatsapp: e.target.value })}
              placeholder="995555123456"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-muted">მხოლოდ ციფრები, ქვეყნის კოდით</p>
          </div>
          <div>
            <label htmlFor="viber" className="mb-1.5 block text-sm font-medium text-ink">
              Viber
            </label>
            <input
              id="viber"
              type="text"
              inputMode="numeric"
              value={form.phoneViber}
              onChange={(e) => setForm({ ...form, phoneViber: e.target.value })}
              placeholder="995555123456"
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="messenger" className="mb-1.5 block text-sm font-medium text-ink">
            განვადების Messenger (ფეისბუქ გვერდი)
          </label>
          <input
            id="messenger"
            type="text"
            value={form.messengerPage}
            onChange={(e) => setForm({ ...form, messengerPage: e.target.value })}
            placeholder="100079979327163"
            className={inputClass}
          />
          {/*
            ⚠ შემოწმება იქვე, აკრეფისას: share ბმული ყველაზე ხშირი შეცდომაა
            (ფეისბუქის „გაზიარება“ სწორედ მას იძლევა) და ID მასში არ წერია.
          */}
          {form.messengerPage.trim() && !messengerPageId(form.messengerPage) ? (
            <p className="mt-1 text-xs text-danger">
              ბმული ვერ ამოვიცანი. ჩაწერეთ გვერდის ID ან ბრაუზერის მისამართის ზოლიდან
              დაკოპირებული ბმული. „გაზიარების“ (share) ბმული არ გამოდგება.
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted">
              ლიბერთისა და სვის კაპიტალის განაცხადი ამ გვერდის Messenger-ში იგზავნება. ცარიელი თუ
              დარჩა, განაცხადი მხოლოდ „მოთხოვნებში“ და ელფოსტაზე მოვა.
            </p>
          )}

          <label className="mt-3 flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={form.installmentEmail}
              onChange={(e) => setForm({ ...form, installmentEmail: e.target.checked })}
              className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
            />
            <span className="text-sm text-body">
              განვადების განაცხადი ელფოსტაზეც მოვიდეს
              <span className="mt-0.5 block text-xs text-muted">
                ტესტირებისას გამორთეთ. განაცხადი „მოთხოვნებში“ ნებისმიერ შემთხვევაში მოვა.
              </span>
            </span>
          </label>
        </div>

        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">
            ელფოსტა
          </label>
          <input
            id="email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className={inputClass}
          />
        </div>

        <LocalizedField
          label="მისამართი"
          value={form.address}
          onChange={(address) => setForm({ ...form, address })}
        />

        <LocalizedField
          label="სამუშაო საათები"
          value={form.workingHours}
          onChange={(workingHours) => setForm({ ...form, workingHours })}
        />
      </section>

      <section className="space-y-4 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">სოციალური ქსელები</h2>
        <p className="text-xs text-muted">
          სრული ბმული. ცარიელი ველის იკონი ფუთერში საერთოდ არ გამოჩნდება.
        </p>

        {(
          [
            ["facebook", "Facebook", "https://facebook.com/..."],
            ["instagram", "Instagram", "https://instagram.com/..."],
            ["tiktok", "TikTok", "https://tiktok.com/@..."],
            ["youtube", "YouTube", "https://youtube.com/@..."],
          ] as const
        ).map(([key, label, placeholder]) => (
          <div key={key}>
            <label htmlFor={key} className="mb-1.5 block text-sm font-medium text-ink">
              {label}
            </label>
            <input
              id={key}
              type="url"
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              placeholder={placeholder}
              className={inputClass}
            />
          </div>
        ))}
      </section>

      <section className="rounded-lg border border-border bg-surface p-5">
        <LocalizedField
          label="ფუთერის აღწერა"
          multiline
          value={form.footerDescription}
          onChange={(footerDescription) => setForm({ ...form, footerDescription })}
        />
      </section>

      {error && <p className="rounded-sm bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface p-3 lg:pl-60">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center justify-center gap-2 rounded-md bg-accent px-6 py-2.5 text-sm font-medium text-accent-ink transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            შენახვა
          </button>
          {saved && (
            <span className="flex items-center gap-1.5 text-sm text-success">
              <Check className="h-4 w-4" />
              შენახულია
            </span>
          )}
        </div>
      </div>
    </form>
  );
}
