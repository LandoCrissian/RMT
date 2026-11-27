export const guestHintKey = 'rmt-guest-save-hint-v1';

export function shouldShowGuestHint({dismissed, guest, savedCount, canSave}: {
  dismissed: boolean|null; guest: boolean; savedCount: number; canSave: boolean;
}) {
  return dismissed === false && guest && savedCount === 0 && canSave;
}

export type InstallHelp = 'ios'|'android'|null;
export function mobileInstallHelp(userAgent: string, platform: string, touchPoints: number): InstallHelp {
  const ios = /iPhone|iPad|iPod/i.test(userAgent) || (/Mac/i.test(platform) && touchPoints > 1);
  if (ios && /Version\/[^ ]+.*Safari\//i.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(userAgent)) return 'ios';
  if (/Android/i.test(userAgent) && /Chrome\//i.test(userAgent) && !/; wv\)|SamsungBrowser|EdgA|OPR|Version\/4\.0/i.test(userAgent)) return 'android';
  return null;
}
