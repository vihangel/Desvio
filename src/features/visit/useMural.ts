import { useCallback, useEffect, useState } from "react";
import type { Mural, MuralService } from "../../domain/mural";
import { mySignature } from "../../shared/mySignature";
// The names on the reception's wall. Null until they arrive, and for good when
// the museum has no wall installed.
export function useMural(service: MuralService | undefined, near: boolean) {
  const [mural, setMural] = useState<Mural | null>(null);
  useEffect(() => {
    if (!service || !near) return;
    let current = true;
    service.read(mySignature.secret()).then(
      (next) => current && setMural(next),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [service, near]);
  const sign = useCallback(
    async (name: string, another: boolean) => {
      const result = await service!.sign({
        secret: mySignature.secret(),
        name,
        another,
      });
      if ("signatures" in result) {
        mySignature.keep();
        mySignature.rememberBefore(null);
        setMural(result);
      }
      return result;
    },
    [service],
  );
  const erase = useCallback(async () => {
    setMural(await service!.erase(mySignature.secret()));
  }, [service]);
  return { mural, sign, erase };
}
