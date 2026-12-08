/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** What a refused back-office action says; set by the middleware, shown by `noteOf`. */
    actionError?: string
  }
}
