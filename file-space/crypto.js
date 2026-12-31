// FILE SPACE client-side encryption vault. The passphrase never leaves this browser.
export const ENCRYPTED_MIME = "application/vnd.filespace.encrypted";
const MAGIC = new Uint8Array([70, 83, 69, 49]); // FSE1
const PBKDF2_ITERATIONS = 600000;
// One shared salt makes the same vault passphrase produce the same key for authorized accounts.
const SHARED_SALT = Uint8Array.from(atob("wXpfkFPgG7tfZoNXHvK/Sw=="), ch => ch.charCodeAt(0));
const CHECK_TEXT = "FILE-SPACE-VAULT-CHECK-v1";

function toBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}
function fromBase64(value) {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
async function deriveKey(passphrase, salt) {
  const material = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function setupOrUnlockVault(supabase, user, passphrase, confirmation = "") {
  if (!passphrase) throw new Error("رمز اصلی را وارد کن.");
  const existing = user?.user_metadata?.filespace_crypto;
  if (!existing) {
    if (passphrase.length < 16) throw new Error("برای رمز اصلی حداقل ۱۶ نویسه انتخاب کن.");
    if (passphrase !== confirmation) throw new Error("تکرار رمز اصلی با رمز اول یکسان نیست.");
    const salt = SHARED_SALT;
    const key = await deriveKey(passphrase, salt);
    const checkIv = crypto.getRandomValues(new Uint8Array(12));
    const check = new Uint8Array(await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: checkIv }, key, new TextEncoder().encode(CHECK_TEXT)
    ));
    const config = {
      version: 2,
      salt: toBase64(salt),
      checkIv: toBase64(checkIv),
      check: toBase64(check)
    };
    const { data, error } = await supabase.auth.updateUser({
      data: { filespace_crypto: config }
    });
    if (error) throw error;
    let savedUser = data?.user || null;
    if (!savedUser?.user_metadata?.filespace_crypto) {
      const { data: refreshed, error: refreshError } = await supabase.auth.getUser();
      if (refreshError) throw refreshError;
      savedUser = refreshed?.user || null;
    }
    if (!savedUser?.user_metadata?.filespace_crypto) {
      throw new Error("سرویس ورود رمز را تأیید نکرد؛ ثبت در حساب انجام نشد. دوباره وارد حساب شو و تلاش کن.");
    }
    return { key, user: savedUser, created: true };
  }
  if (![1, 2].includes(existing.version) || !existing.salt || !existing.checkIv || !existing.check) {
    throw new Error("تنظیمات رمزگذاری قابل شناسایی نیست.");
  }
  const key = await deriveKey(passphrase, fromBase64(existing.salt));
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(existing.checkIv) },
      key,
      fromBase64(existing.check)
    );
    if (new TextDecoder().decode(plain) !== CHECK_TEXT) throw new Error("wrong-key");
  } catch {
    throw new Error("رمز اصلی اشتباه است.");
  }
  return { key, user, created: false };
}

export async function encryptFile(file, key) {
  if (!key) throw new Error("قفل رمزگذاری باز نیست.");
  const original = new Uint8Array(await file.arrayBuffer());
  const mime = new TextEncoder().encode(file.type || "application/octet-stream");
  if (mime.length > 4096) throw new Error("نوع فایل نامعتبر است.");
  const payload = new Uint8Array(4 + mime.length + original.length);
  new DataView(payload.buffer).setUint32(0, mime.length, false);
  payload.set(mime, 4);
  payload.set(original, 4 + mime.length);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv }, key, payload
  ));
  const packed = new Uint8Array(MAGIC.length + iv.length + encrypted.length);
  packed.set(MAGIC, 0);
  packed.set(iv, MAGIC.length);
  packed.set(encrypted, MAGIC.length + iv.length);
  return new Blob([packed], { type: ENCRYPTED_MIME });
}

export async function decryptFile(blob, key) {
  if (!key) throw new Error("ابتدا قفل رمزگذاری را باز کن.");
  const packed = new Uint8Array(await blob.arrayBuffer());
  if (packed.length < 32 || !MAGIC.every((v, i) => packed[i] === v)) {
    throw new Error("ساختار فایل رمزگذاری‌شده معتبر نیست.");
  }
  const iv = packed.slice(4, 16);
  const encrypted = packed.slice(16);
  let plain;
  try {
    plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, encrypted));
  } catch {
    throw new Error("رمزگشایی انجام نشد؛ رمز اصلی یا سلامت فایل را بررسی کن.");
  }
  if (plain.length < 4) throw new Error("محتوای رمزگشایی‌شده ناقص است.");
  const mimeLength = new DataView(plain.buffer, plain.byteOffset, plain.byteLength).getUint32(0, false);
  if (mimeLength > 4096 || 4 + mimeLength > plain.length) throw new Error("فراداده فایل نامعتبر است.");
  const mime = new TextDecoder().decode(plain.slice(4, 4 + mimeLength)) || "application/octet-stream";
  return new Blob([plain.slice(4 + mimeLength)], { type: mime });
}
