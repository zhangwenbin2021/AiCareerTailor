import Image from "next/image";
import Link from "next/link";

export default function Header() {
  return (
    <header className="border-b border-neutral-200 bg-white">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/logo.svg"
            alt="AI Career Tailor logo"
            width={32}
            height={32}
            priority
          />
          <span className="text-lg font-semibold tracking-tight">
            AI Career Tailor
          </span>
        </Link>
      </div>
    </header>
  );
}
