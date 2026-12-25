// Delay all imports with side effects until after claiming the namespace.
globalThis.Liko ??= {};
const existing = globalThis.Liko.Responsive_Liko;
if (existing) {
  if (existing.failed) {
    console.warn(
      'Responsive_Liko did not start (earlier initialization failed); reload the page to retry',
      existing.error,
    );
  } else console.info('Responsive_Liko already loaded');
} else {
  const namespace = (globalThis.Liko.Responsive_Liko = {});
  const fail = (error, release) => {
    namespace.error = error instanceof Error ? error.stack || String(error) : String(error);
    namespace.failed = true;
    console.error('Responsive_Liko initialization failed', error);
    // Nothing ran if the module never loaded, so a second load may safely try again. After start() began,
    // mod registration or hooks may already exist and must not be duplicated: keep the namespace, marked failed.
    if (release && globalThis.Liko.Responsive_Liko === namespace) delete globalThis.Liko.Responsive_Liko;
  };
  const load = () =>
    import('./app.js').then(
      ({ start }) => {
        try {
          start(namespace);
        } catch (error) {
          fail(error, false);
        }
      },
      (error) => fail(error, true),
    );
  // ModSDK is not bundled: BC loads it itself (Scripts/lib/bcmodsdk.min.js). A plugin manager may run
  // this file before that script has executed, so wait for the global instead of failing for good.
  let waited = 0;
  const whenSdkReady = () => {
    if (globalThis.bcModSdk) return load();
    if (++waited === 60) console.warn('Responsive_Liko is still waiting for BC ModSDK (window.bcModSdk)');
    setTimeout(whenSdkReady, 500);
  };
  whenSdkReady();
}
