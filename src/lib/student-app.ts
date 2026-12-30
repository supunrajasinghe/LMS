import "server-only";

/** The student app as the owner has published it (docs/deploy.md, plan 0001 D-47). */
export function studentApp(env: NodeJS.ProcessEnv = process.env) {
  const url = env.STUDENT_APP_APK_URL ?? "";
  return {
    /** Direct link to the Android file; null until there is one. */
    apkUrl: /^https?:\/\//.test(url) ? url : null,
    version: env.STUDENT_APP_VERSION || null,
    /** Older versions must update before they can go on. */
    minVersion: env.STUDENT_APP_MIN_VERSION || "1.0.0",
  };
}
