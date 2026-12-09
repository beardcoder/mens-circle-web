/** A refusal worded for whoever asked (full, twice, past, already listed), with its HTTP status; actions pass it on as the form's message. */
export class Refusal extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}
