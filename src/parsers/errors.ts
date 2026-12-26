export class PdfPasswordRequiredError extends Error {
  public readonly code: number;
  constructor(code: number, message?: string) {
    super(
      message ||
        (code === 2
          ? 'Incorrect PDF password. Please try again.'
          : 'This PDF statement is password-protected.')
    );
    this.name = 'PdfPasswordRequiredError';
    this.code = code;
  }
}
