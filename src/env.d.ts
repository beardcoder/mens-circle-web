/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** The note above a back-office page: a refused action, or what a redirect's `?ok=` asked for. Set by the middleware, shown by `AdminLayout`. */
    note?: { text: string; tone: 'success' | 'error' }
  }
}
