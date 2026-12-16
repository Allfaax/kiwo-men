import { useEffect } from "react";

export default function useAccountTitle(title) {
  useEffect(() => {
    if (!title) return;
    document.title = title + " | KIWO MEN";
    return () => {
      document.title = "KIWO MEN";
    };
  }, [title]);
}
