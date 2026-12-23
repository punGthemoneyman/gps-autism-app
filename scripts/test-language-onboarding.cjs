const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

test("language is chosen once at account setup and remains editable in account settings", () => {
  const provider = fs.readFileSync("app/locale-provider.tsx", "utf8");
  const settings = fs.readFileSync("app/account-settings.tsx", "utf8");
  const signIn = fs.readFileSync("app/signin/email-signin.tsx", "utf8");

  assert.match(provider, /needsLanguageSetup/);
  assert.match(provider, /First-time account setup/);
  assert.match(provider, /\/api\/profile\/language/);
  assert.match(provider, /Save language and continue/);
  assert.doesNotMatch(provider, /gps-translation-consent-v1/);
  assert.doesNotMatch(provider, /Continue with \{APP_LANGUAGES/);

  assert.match(settings, /will not ask again on every feature/);
  assert.match(settings, /AccountSettings/);
  assert.match(signIn, /Choose your app language/);
  assert.match(signIn, /change it later in Account → Settings/);
});
