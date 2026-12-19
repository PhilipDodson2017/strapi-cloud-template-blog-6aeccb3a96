module.exports = ({ env }) => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET'),
  },
  apiToken: {
    salt: env('API_TOKEN_SALT'),
  },
  // Without an encryption key Strapi shows an API token's plaintext once, at
  // creation or regeneration, and never again. With one, the admin panel can
  // reveal it later, which is what makes rotation without downtime practical.
  // https://docs.strapi.io/cms/features/api-tokens
  secrets: {
    encryptionKey: env('ENCRYPTION_KEY'),
  },
  transfer: {
    token: {
      salt: env('TRANSFER_TOKEN_SALT'),
    },
  },
  flags: {
    nps: env.bool('FLAG_NPS', true),
    promoteEE: env.bool('FLAG_PROMOTE_EE', true),
  },
});
