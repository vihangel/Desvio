import { useDialogFocus } from "./useDialogFocus";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useQuality } from "./quality";
import { preferences, usePreferences, type TextSize } from "./preferences";
const sizes: [TextSize, string][] = [
  ["normal", "Normal"],
  ["large", "Grande"],
  ["xlarge", "Muito grande"],
];
function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="a11y-toggle">
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <b>{label}</b>
        <small>{hint}</small>
      </span>
    </label>
  );
}
export default function AccessibilityPanel({
  onClose,
}: {
  onClose: () => void;
}) {
  const prefs = usePreferences();
  const light = useQuality() === "light";
  const panel = useDialogFocus<HTMLDivElement>(onClose, (dialog) =>
    dialog.querySelector<HTMLElement>("input"),
  );
  return createPortal(
    <div className="scrim" onClick={onClose}>
      <div
        ref={panel}
        className="a11y-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="a11y-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="a11y-panel-header">
          <h2 id="a11y-title">Acessibilidade</h2>
          <button className="dismiss" aria-label="Fechar" onClick={onClose}>
            <X />
          </button>
        </div>
        <fieldset className="a11y-sizes">
          <legend>Tamanho do texto</legend>
          <div>
            {sizes.map(([size, label]) => (
              <label
                key={size}
                className={prefs.textSize === size ? "selected" : ""}
              >
                <input
                  type="radio"
                  name="text-size"
                  checked={prefs.textSize === size}
                  onChange={() => preferences.set({ textSize: size })}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Toggle
          label="Alto contraste"
          hint="Fundo branco, texto preto e bordas reforçadas."
          checked={prefs.highContrast}
          onChange={(highContrast) => preferences.set({ highContrast })}
        />
        <Toggle
          label="Leitura facilitada"
          hint="Mais espaço entre letras e linhas, e links sublinhados."
          checked={prefs.easyReading}
          onChange={(easyReading) => preferences.set({ easyReading })}
        />
        <Toggle
          label="Som no museu 3D"
          hint="Os vídeos começam sem som. Ligue para ouvir ao ficar de frente para eles."
          checked={prefs.sound}
          onChange={(sound) => preferences.set({ sound })}
        />
        <Toggle
          label="Salas mais claras"
          hint="No museu 3D, salas montadas com pouca luz ficam mais iluminadas."
          checked={prefs.brightRooms}
          onChange={(brightRooms) => preferences.set({ brightRooms })}
        />
        <Toggle
          label="Museu mais leve"
          hint="Mostra o museu 3D com menos detalhes, para celulares mais antigos ou internet lenta."
          checked={light}
          onChange={(light) => preferences.set({ light })}
        />
        <Toggle
          label="Tradução em Libras (VLibras)"
          hint="Mostra o tradutor de Libras do Governo Federal. Ele é carregado de vlibras.gov.br."
          checked={prefs.libras}
          onChange={(libras) => preferences.set({ libras })}
        />
        <button className="link-button" onClick={() => preferences.reset()}>
          Voltar ao padrão
        </button>
      </div>
    </div>,
    document.body,
  );
}
