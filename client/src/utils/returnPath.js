export function getSafeReturnPath(from) {
  if (
    typeof from !== "string" ||
    !from.startsWith("/") ||
    from.startsWith("//") ||
    from.includes("\\") ||
    Array.from(from).some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)
  ) {
    return "/";
  }

  try {
    const destination = new URL(from, window.location.origin);

    if (destination.origin !== window.location.origin) {
      return "/";
    }

    const allowedPaths = [
      "/",
      "/products",
      "/cart",
      "/wishlist",
      "/profile",
      "/profile/change-password",
      "/account",
      "/account/profile",
      "/account/security",
      "/account/addresses",
      "/account/orders",
      "/account/wallet",
      "/checkout",
    ];

    const isProductDetails = /^\/products\/[a-fA-F0-9]{24}$/.test(
      destination.pathname,
    );

    if (
      !allowedPaths.includes(destination.pathname) &&
      !isProductDetails &&
      !/^\/(account\/orders|checkout\/(payment|success|failure))\/[a-f0-9]{24}$/i.test(
        destination.pathname,
      )
    ) {
      return "/";
    }

    return destination.pathname + destination.search + destination.hash;
  } catch {
    return "/";
  }
}
