"use client";
import { useRouter } from "next/navigation";
export default function BackButton() {
  const router = useRouter();
  return (
    <button type="button" className="btn btn-secondary btn-small" aria-label="Go back"
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}>
      ← Back
    </button>
  );
}
