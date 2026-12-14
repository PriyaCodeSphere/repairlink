// Render supplies RENDER=true at build time. Keep local previews on loopback.
export function resolveBuildConfig(env = process.env, args = process.argv) {
  const production = env.RENDER === 'true' || args.includes('--production');
  return {
    production,
    configPath: env.REPAIRLINK_CONFIG || (production ? 'config/production.json' : 'config/sites.json')
  };
}
