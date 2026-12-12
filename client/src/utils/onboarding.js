export const ONBOARDING_STORAGE_KEY = 'rutaquilla_onboarding_v1';

export function hasCompletedOnboarding() {
  try {
    const val = localStorage.getItem(ONBOARDING_STORAGE_KEY);
    return val === 'completed' || val === 'skipped';
  } catch {
    return false;
  }
}

export function markOnboardingDone(status = 'completed') {
  try {
    localStorage.setItem(ONBOARDING_STORAGE_KEY, status === 'skipped' ? 'skipped' : 'completed');
  } catch {
    // Ignorado en modos de almacenamiento restringido
  }
}
