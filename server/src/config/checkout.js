module.exports = {
  shipping: (discountedSubtotal) => (discountedSubtotal >= 1999 ? 0 : 80),
  holdMs: 15 * 60 * 1000,
  fail(message, statusCode = 409) {
    throw Object.assign(new Error(message), { statusCode });
  },
};
