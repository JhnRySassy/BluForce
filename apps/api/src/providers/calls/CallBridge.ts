/**
 * Masked calling between customer and pro (H6 · Call your pro, P4e · Call customer).
 * Strategy pattern: swap in a telephony proxy (e.g. a number-masking service) without touching services.
 */
export interface CallTarget {
  dial: string;
  masked: boolean;
}
export abstract class CallBridge {
  abstract connect(
    callerId: string,
    other: { id: string; phone: string | null },
  ): Promise<CallTarget>;
}

/** Default: both sides call the BLUFORCE hotline, which connects the job — nobody sees the other's number. */
export class HotlineCallBridge extends CallBridge {
  constructor(private readonly hotline: string) {
    super();
  }
  async connect(): Promise<CallTarget> {
    return { dial: this.hotline, masked: true };
  }
}

/** Development only: dials the other party directly. */
export class DirectCallBridge extends CallBridge {
  constructor(private readonly fallback: string) {
    super();
  }
  async connect(
    _callerId: string,
    other: { id: string; phone: string | null },
  ): Promise<CallTarget> {
    return other.phone
      ? { dial: other.phone, masked: false }
      : { dial: this.fallback, masked: true };
  }
}
