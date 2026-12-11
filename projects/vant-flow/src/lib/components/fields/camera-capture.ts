export type VfCameraState = 'idle' | 'ready' | 'unsupported' | 'denied' | 'unavailable' | 'error';
type CameraIssue = Exclude<VfCameraState, 'idle' | 'ready'>;

const ISSUES: Record<string, { state: CameraIssue; message: string }> = {
  denied: { state: 'denied', message: 'Camera permission was denied. You can allow it in the browser settings or continue with file upload.' },
  missing: { state: 'unavailable', message: 'No camera was found for this device or the selected camera is unavailable. You can still upload an image.' },
  busy: { state: 'unavailable', message: 'The camera is unavailable right now, possibly because another app is using it. Upload is still available.' },
  unsupported: { state: 'unsupported', message: 'This browser does not support camera capture for this field. You can still upload an image.' },
  failed: { state: 'error', message: 'The camera could not be opened. You can still upload an image.' }
};

const ISSUE_BY_ERROR: Record<string, keyof typeof ISSUES> = {
  NotAllowedError: 'denied', PermissionDeniedError: 'denied', SecurityError: 'denied',
  NotFoundError: 'missing', DevicesNotFoundError: 'missing', OverconstrainedError: 'missing',
  NotReadableError: 'busy', TrackStartError: 'busy',
  NotSupportedError: 'unsupported', TypeError: 'unsupported'
};

/**
 * Whether an Attach field can capture from the camera, and what to tell the person when it cannot. Upload always
 * stays available; this only decides the camera button and its status line.
 */
export class VfCameraCapture {
  state: VfCameraState = 'idle';
  message = '';
  checking = false;
  private lastEnabled?: boolean;

  /** Re-reads support when capture is switched on or off. */
  refresh(enabled: boolean) {
    if (this.lastEnabled === enabled) return;
    this.lastEnabled = enabled;
    if (!enabled) {
      this.set('idle', '');
      return;
    }
    const captureSupported = typeof document !== 'undefined' && 'capture' in document.createElement('input');
    const canPreflight = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
    if (captureSupported || canPreflight) {
      this.set('ready', 'Use the camera button to capture an image, or keep using upload.');
    } else if (typeof window !== 'undefined' && !window.isSecureContext) {
      this.set('unsupported', 'Camera capture needs a secure browser context on this device. Upload is still available.');
    } else {
      this.set('unsupported', 'Camera capture is not supported on this browser or device. Upload is still available.');
    }
  }

  /** Asks for camera access before opening the capture input; false, with a message, when it is not available. */
  async prepare(facingMode: string, warn: (message: string) => void): Promise<boolean> {
    if (this.state === 'unsupported') {
      warn(this.message || 'Camera capture is not supported on this browser or device.');
      return false;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return true;
    this.checking = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facingMode } } });
      stream.getTracks().forEach(track => track.stop());
      this.set('ready', 'Camera access is available. Capture an image or switch back to upload anytime.');
      return true;
    } catch (error) {
      const name = typeof error === 'object' && error && 'name' in error ? String((error as { name?: string }).name) : '';
      const issue = ISSUES[ISSUE_BY_ERROR[name] ?? 'failed'];
      this.set(issue.state, issue.message);
      warn(issue.message);
      return false;
    } finally {
      this.checking = false;
    }
  }

  captured() {
    this.set('ready', 'Camera is ready. You can capture again or upload normally.');
  }

  get statusClasses(): string {
    if (this.state === 'ready') return 'border-vf-success-200 bg-vf-success-50 text-vf-success-700';
    if (this.state === 'idle') return 'border-vf-neutral-200 bg-vf-neutral-50 text-vf-neutral-500';
    return 'border-vf-warning-200 bg-vf-warning-50 text-vf-warning-700';
  }

  private set(state: VfCameraState, message: string) {
    this.state = state;
    this.message = message;
  }
}
