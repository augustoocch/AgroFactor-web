import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

export default function NoEncontrada() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-md rounded-2xl border border-risk-alto bg-risk-alto-bg p-8 text-center">
        <BrandMark className="mx-auto h-9 w-9" />
        <h1 className="mt-4 font-display text-lg font-medium text-risk-alto">No encontramos esa página</h1>
        <p className="mx-auto mt-1 max-w-sm text-sm text-ink-700">
          Puede que el link esté mal escrito o que ya no exista. Volvé a tus campos y seguí desde ahí.
        </p>
        <div className="mt-4 flex justify-center">
          <Link
            href="/establecimientos"
            className="rounded-full border border-paper-300 bg-paper-50 px-4 py-2 text-sm font-medium text-ink-700 transition-colors hover:border-brand-500 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          >
            Volver a mis campos
          </Link>
        </div>
      </div>
    </main>
  );
}
