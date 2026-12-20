type PhoneHints = {
  userAgent: string;
  shortSide: number;
  coarse: boolean;
};

function readPhoneHints(): PhoneHints {
  return {
    userAgent: globalThis.navigator?.userAgent ?? "",
    shortSide: Math.min(globalThis.screen?.width ?? 0, globalThis.screen?.height ?? 0),
    coarse: globalThis.matchMedia?.("(pointer: coarse)")?.matches ?? false,
  };
}

/** Phones stay in portrait. Tablets and desktop windows are left free. */
export function isPhoneDevice(device: PhoneHints = readPhoneHints()) {
  if (/iPad|Android(?!.*Mobile)/i.test(device.userAgent)) return false;
  if (/iPhone|iPod|Android.+Mobile|Windows Phone/i.test(device.userAgent)) return true;
  return device.coarse && device.shortSide > 0 && device.shortSide <= 500;
}

/** Ask a phone to stay in portrait. Desktop and unsupported locks are ignored. */
export async function lockPortrait(
  orientation: ScreenOrientation | undefined = globalThis.screen?.orientation,
  phone: boolean = isPhoneDevice(),
) {
  if (!phone || !orientation?.lock) return;
  try {
    await orientation.lock("portrait");
  } catch {
    // Safari and some installed apps refuse the lock.
  }
}
