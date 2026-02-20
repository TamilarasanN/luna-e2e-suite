declare namespace Deno {
  export const env: { get(key: string): string | undefined };
}

declare module "https://deno.land/std/http/server.ts" {
  export function serve(
    handler: (req: Request) => Response | Promise<Response>,
    options?: { port?: number; hostname?: string }
  ): void;
}
