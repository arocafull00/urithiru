const worker = {
  async scheduled(_controller, env) {
    const response = await fetch(`${env.APP_URL}/api/cron/error-alerts`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.CRON_SECRET}` },
      signal: AbortSignal.timeout(290000),
    });
    if (!response.ok) throw new Error(`Urithiru respondió ${response.status}.`);
  },
};

export default worker;
