import { useState } from "react";
import type {
  Artwork,
  ExhibitionRoom,
  MediaType,
  RoomLight,
  Vector3,
} from "../../../domain/entities";
import { LIGHT_LIMITS } from "../../../domain/constants";
import {
  FLOOR_COLORS,
  LIGHTING_PRESETS,
  roomFloor,
  toCorridorSpace,
  toRoomSpace,
  type LightingPreset,
} from "../../../domain/lighting";
import { placeOf, scenographyFor } from "../../../domain/scenography";
import { roomSlots, slotLabel, slotSupports } from "../../../domain/slots";
import { NumberField, SelectField, TextField, useConfirm } from "../ui";
import type { StageLayout } from "./useStageLayout";
import type { GizmoMode } from "./StageCanvas";
const deg = (rad: number) => Math.round((rad * 180) / Math.PI);
const rad = (d: number) => (d * Math.PI) / 180;
const STEP = 0.1;
const floorOptions = [
  { value: "smooth", label: "Liso" },
  { value: "bricks", label: "Tijolinho" },
  { value: "plush", label: "Carpete felpudo" },
] as const;
type Tab = "works" | "lights" | "room";
// Buttons that move something a little at a time: the way to adjust without
// dragging, by keyboard, screen reader or touch.
function Nudge({
  label,
  less,
  more,
  onLess,
  onMore,
}: {
  label: string;
  less: string;
  more: string;
  onLess: () => void;
  onMore: () => void;
}) {
  return (
    <div className="orientation-row">
      <span>{label}</span>
      <button
        type="button"
        className="outline"
        aria-label={`${label}: ${less}`}
        onClick={onLess}
      >
        −
      </button>
      <button
        type="button"
        className="outline"
        aria-label={`${label}: ${more}`}
        onClick={onMore}
      >
        +
      </button>
    </div>
  );
}
function WorkFields({
  room,
  stage,
  art,
  type,
  advanced,
}: {
  room: ExhibitionRoom;
  stage: StageLayout;
  art: Artwork;
  type: MediaType;
  advanced: boolean;
}) {
  const placement = stage.layout.placements.find(
    (p) => p.id === art.placement.id,
  )!;
  const [x, y, z] = toRoomSpace(room, placement.position);
  const onWall = type !== "model";
  const move = (dx: number, dy: number, dz: number) =>
    stage.updatePlacement(placement.id, {
      position: toCorridorSpace(room, [x + dx, y + dy, z + dz]),
    });
  const setLocal = (index: number, value: number) => {
    const local: Vector3 = [x, y, z];
    local[index] = value;
    stage.updatePlacement(placement.id, {
      position: toCorridorSpace(room, local),
    });
  };
  const turn = (degrees: number) => {
    const rotation = [...placement.rotation] as Vector3;
    rotation[1] += rad(degrees);
    stage.updatePlacement(placement.id, { rotation });
  };
  const size = placement.scale[0];
  return (
    <div className="stage-fields">
      <h3>{art.title}</h3>
      <SelectField
        label="Posição sugerida"
        hint="A obra vai para o ponto escolhido. Se já houver uma obra lá, as duas trocam de lugar."
        value={placement.slotId}
        options={roomSlots(room)
          .filter((s) => slotSupports(s, type))
          .map((s) => ({ value: s.id, label: slotLabel(room, s.id) }))}
        onChange={(slotId) => stage.moveToSlot(placement.id, slotId)}
      />
      {onWall ? (
        <Nudge
          label="Ao longo da parede"
          less="para o fundo"
          more="para a entrada"
          onLess={() => move(0, 0, -STEP)}
          onMore={() => move(0, 0, STEP)}
        />
      ) : (
        <>
          <Nudge
            label="Lateral"
            less="para a esquerda"
            more="para a direita"
            onLess={() => move(-STEP, 0, 0)}
            onMore={() => move(STEP, 0, 0)}
          />
          <Nudge
            label="Profundidade"
            less="para o fundo"
            more="para a entrada"
            onLess={() => move(0, 0, -STEP)}
            onMore={() => move(0, 0, STEP)}
          />
        </>
      )}
      {onWall && (
        <Nudge
          label="Altura"
          less="mais baixo"
          more="mais alto"
          onLess={() => move(0, -STEP, 0)}
          onMore={() => move(0, STEP, 0)}
        />
      )}
      {!onWall && (
        <Nudge
          label="Girar"
          less="15° para um lado"
          more="15° para o outro"
          onLess={() => turn(-15)}
          onMore={() => turn(15)}
        />
      )}
      <Nudge
        label="Tamanho"
        less="menor"
        more="maior"
        onLess={() =>
          stage.updatePlacement(placement.id, {
            scale: [size * 0.9, size * 0.9, size * 0.9],
          })
        }
        onMore={() =>
          stage.updatePlacement(placement.id, {
            scale: [size * 1.1, size * 1.1, size * 1.1],
          })
        }
      />
      {advanced && (
        <div className="field-row field-row-3">
          <NumberField
            label="Lateral"
            unit="m"
            value={Math.round(x * 100) / 100}
            min={-4.8}
            max={4.8}
            onChange={(v) => setLocal(0, v)}
          />
          <NumberField
            label="Altura"
            unit="m"
            value={Math.round(y * 100) / 100}
            min={0}
            max={3.8}
            onChange={(v) => setLocal(1, v)}
          />
          <NumberField
            label="Profundidade"
            unit="m"
            value={Math.round(z * 100) / 100}
            min={-5.7}
            max={5.7}
            onChange={(v) => setLocal(2, v)}
          />
          <NumberField
            label="Direção"
            unit="°"
            integer
            value={((deg(placement.rotation[1]) % 360) + 360) % 360}
            min={0}
            max={359}
            onChange={(v) => {
              const rotation = [...placement.rotation] as Vector3;
              rotation[1] = rad(v);
              stage.updatePlacement(placement.id, { rotation });
            }}
          />
          <NumberField
            label="Tamanho"
            unit="×"
            value={size}
            min={0.1}
            max={4}
            onChange={(v) =>
              stage.updatePlacement(placement.id, { scale: [v, v, v] })
            }
          />
        </div>
      )}
    </div>
  );
}
function LightFields({
  stage,
  light,
  index,
  works,
  room,
  advanced,
}: {
  stage: StageLayout;
  light: RoomLight;
  index: number;
  works: Artwork[];
  room: ExhibitionRoom;
  advanced: boolean;
}) {
  const confirm = useConfirm();
  const update = (patch: Partial<RoomLight>) =>
    stage.updateLight(light.id, patch);
  const shadows = stage.layout.lights.filter(
    (l) => l.castShadow && l.id !== light.id,
  ).length;
  const [x, y, z] = light.position;
  const move = (dx: number, dy: number, dz: number) =>
    update({ position: [x + dx, y + dy, z + dz] });
  return (
    <div className="stage-fields">
      <h3>
        {light.kind === "spot" ? "Foco" : "Luz"} {index + 1}
      </h3>
      <div className="field-row">
        <TextField
          label="Cor"
          type="color"
          value={light.color}
          onChange={(color) => update({ color })}
        />
        <NumberField
          label="Intensidade"
          hint="0 apaga a luz."
          value={light.intensity}
          min={LIGHT_LIMITS.intensity.min}
          max={LIGHT_LIMITS.intensity.max}
          onChange={(intensity) => update({ intensity })}
        />
      </div>
      {light.kind === "spot" && (
        <SelectField
          label="Apontar para"
          value=""
          options={[
            { value: "", label: "Escolha uma obra" },
            ...works.map((w) => ({ value: w.placement.id, label: w.title })),
          ]}
          onChange={(id) => {
            const placement = stage.layout.placements.find((p) => p.id === id);
            if (placement)
              update({ target: toRoomSpace(room, placement.position) });
          }}
        />
      )}
      <Nudge
        label="Lateral"
        less="para a esquerda"
        more="para a direita"
        onLess={() => move(-STEP * 2, 0, 0)}
        onMore={() => move(STEP * 2, 0, 0)}
      />
      <Nudge
        label="Profundidade"
        less="para o fundo"
        more="para a entrada"
        onLess={() => move(0, 0, -STEP * 2)}
        onMore={() => move(0, 0, STEP * 2)}
      />
      <Nudge
        label="Altura"
        less="mais baixo"
        more="mais alto"
        onLess={() => move(0, -STEP * 2, 0)}
        onMore={() => move(0, STEP * 2, 0)}
      />
      {advanced && (
        <div className="field-row field-row-3">
          <NumberField
            label="Alcance"
            unit="m"
            value={light.distance}
            min={LIGHT_LIMITS.distance.min}
            max={LIGHT_LIMITS.distance.max}
            onChange={(distance) => update({ distance })}
          />
          {light.kind === "spot" && (
            <>
              <NumberField
                label="Abertura"
                unit="°"
                integer
                value={deg(light.angle ?? rad(30))}
                min={LIGHT_LIMITS.angle.min}
                max={LIGHT_LIMITS.angle.max}
                onChange={(v) => update({ angle: rad(v) })}
              />
              <NumberField
                label="Suavidade"
                hint="0 é borda marcada; 1, bem difusa."
                value={light.penumbra ?? 0.4}
                min={0}
                max={1}
                onChange={(penumbra) => update({ penumbra })}
              />
            </>
          )}
        </div>
      )}
      {advanced && (
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={!!light.castShadow}
            disabled={!light.castShadow && shadows >= LIGHT_LIMITS.shadows}
            onChange={(e) => update({ castShadow: e.target.checked })}
          />
          Fazer sombra (no máximo {LIGHT_LIMITS.shadows} por sala; pesa no
          celular)
        </label>
      )}
      <button
        type="button"
        className="link-button danger-link"
        onClick={async () => {
          if (
            await confirm({
              title: "Apagar esta luz?",
              body: "Você pode desfazer antes de salvar.",
              confirmLabel: "Apagar luz",
              tone: "danger",
            })
          )
            stage.removeLight(light.id);
        }}
      >
        Apagar esta luz
      </button>
    </div>
  );
}
export default function StagePanel({
  room,
  works,
  stage,
  mediaTypes,
  advanced,
  onAdvanced,
  mode,
  onMode,
  unlit,
}: {
  room: ExhibitionRoom;
  works: Artwork[];
  stage: StageLayout;
  mediaTypes: Record<string, MediaType>;
  advanced: boolean;
  onAdvanced: (advanced: boolean) => void;
  mode: GizmoMode;
  onMode: (mode: GizmoMode) => void;
  unlit: string[];
}) {
  const [tab, setTab] = useState<Tab>("works");
  const [preset, setPreset] = useState<LightingPreset>("gallery");
  const confirm = useConfirm();
  const { layout, selection, select } = stage;
  const scenography = scenographyFor(room);
  const missing = scenography?.places.filter(
    (p) => !works.some((w) => placeOf(scenography, w.title) === p),
  );
  const selectedWork =
    selection?.kind === "work"
      ? works.find((w) => w.placement.id === selection.id)
      : undefined;
  const lightIndex =
    selection?.kind === "light"
      ? layout.lights.findIndex((l) => l.id === selection.id)
      : -1;
  const shownTab =
    selection?.kind === "light" ? "lights" : selectedWork ? "works" : tab;
  const tabs: [Tab, string][] = [
    ["works", "Obras"],
    ["lights", "Luzes"],
    ["room", "Paredes, piso e luz"],
  ];
  return (
    <aside className="stage-panel" aria-label="Propriedades">
      <div className="segmented" role="radiogroup" aria-label="Modo">
        {(
          [
            [false, "Simples"],
            [true, "Avançado"],
          ] as const
        ).map(([value, label]) => (
          <label key={label} className={advanced === value ? "selected" : ""}>
            <input
              type="radio"
              name="stage-mode"
              checked={advanced === value}
              onChange={() => onAdvanced(value)}
            />
            {label}
          </label>
        ))}
      </div>
      {advanced && selectedWork && (
        <div className="chip-row" role="group" aria-label="Ferramenta">
          {(
            [
              ["translate", "Mover"],
              ["rotate", "Girar"],
              ["scale", "Tamanho"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              className={mode === value ? "chip active" : "chip"}
              onClick={() => onMode(value)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="chip-row" role="tablist" aria-label="Partes da sala">
        {tabs.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={shownTab === value}
            className={shownTab === value ? "chip active" : "chip"}
            onClick={() => {
              select(null);
              setTab(value);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {shownTab === "works" &&
        (selectedWork ? (
          <>
            <WorkFields
              room={room}
              stage={stage}
              art={selectedWork}
              type={mediaTypes[selectedWork.placement.id]}
              advanced={advanced}
            />
            <button
              type="button"
              className="link-button"
              onClick={() => select(null)}
            >
              ← Todas as obras
            </button>
          </>
        ) : (
          <>
            <p className="field-hint">
              Toque em uma obra, aqui ou na sala, para movê-la. No modo simples,
              os pontos azuis são as posições sugeridas.
            </p>
            <ul className="stage-list">
              {works.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    onClick={() => select({ kind: "work", id: w.placement.id })}
                  >
                    {w.title}
                    {unlit.includes(w.placement.id) && (
                      <small> · pode ficar escura</small>
                    )}
                  </button>
                </li>
              ))}
              {!works.length && <li>Esta sala ainda não tem obras.</li>}
            </ul>
            {scenography && (
              <div className="stage-exhibition">
                <h3>Montagem da exposição</h3>
                <p className="field-hint">
                  Esta sala recria “{scenography.name}”. O botão leva cada obra
                  ao lugar que ela tinha na exposição e acerta as luzes e as
                  cores.
                </p>
                <button
                  type="button"
                  className="outline"
                  onClick={async () => {
                    if (
                      await confirm({
                        title: "Montar como na exposição?",
                        body: "Muda a posição e o tamanho das obras, as luzes e as cores da sala. Dá para desfazer antes de salvar.",
                        confirmLabel: "Montar",
                      })
                    )
                      stage.arrange(
                        Object.fromEntries(
                          works.map((w) => [w.placement.id, w.title]),
                        ),
                      );
                  }}
                >
                  Montar como na exposição
                </button>
                {!!missing?.length && (
                  <p className="field-hint">
                    Lugares marcados na sala, à espera da obra:{" "}
                    {missing.map((p) => p.work).join(", ")}. Ao cadastrar uma
                    obra com esse nome, use o botão de novo.
                  </p>
                )}
              </div>
            )}
          </>
        ))}
      {shownTab === "lights" &&
        (lightIndex >= 0 ? (
          <>
            <LightFields
              stage={stage}
              light={layout.lights[lightIndex]}
              index={lightIndex}
              works={works}
              room={room}
              advanced={advanced}
            />
            <button
              type="button"
              className="link-button"
              onClick={() => select(null)}
            >
              ← Todas as luzes
            </button>
          </>
        ) : (
          <>
            <div className="inline-actions">
              <SelectField
                label="Estilo pronto"
                hint={
                  LIGHTING_PRESETS.find((p) => p.id === preset)?.description
                }
                value={preset}
                options={LIGHTING_PRESETS.map((p) => ({
                  value: p.id,
                  label: p.label,
                }))}
                onChange={setPreset}
              />
              <button
                type="button"
                className="outline"
                onClick={async () => {
                  if (
                    await confirm({
                      title: "Trocar a iluminação da sala?",
                      body: "As luzes atuais são substituídas pelo estilo escolhido. Dá para desfazer antes de salvar.",
                      confirmLabel: "Aplicar estilo",
                    })
                  )
                    stage.applyPreset(preset);
                }}
              >
                Aplicar estilo
              </button>
            </div>
            <ul className="stage-list">
              {layout.lights.map((l, i) => (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => select({ kind: "light", id: l.id })}
                  >
                    <span
                      className="swatch"
                      style={{ background: l.color }}
                      aria-hidden="true"
                    />
                    {l.kind === "spot" ? "Foco" : "Luz"} {i + 1}
                    {l.intensity === 0 && <small> · apagada</small>}
                  </button>
                </li>
              ))}
            </ul>
            <div className="inline-actions">
              <button
                type="button"
                className="outline"
                disabled={layout.lights.length >= LIGHT_LIMITS.perRoom}
                onClick={() => stage.addLight("spot")}
              >
                + Foco
              </button>
              <button
                type="button"
                className="outline"
                disabled={layout.lights.length >= LIGHT_LIMITS.perRoom}
                onClick={() => stage.addLight("point")}
              >
                + Luz difusa
              </button>
            </div>
            <small className="field-hint">
              {layout.lights.length} de {LIGHT_LIMITS.perRoom} luzes. Focos
              iluminam um ponto; luzes difusas clareiam em volta.
            </small>
          </>
        ))}
      {shownTab === "room" && (
        <div className="stage-fields">
          <SelectField
            label="Piso"
            value={roomFloor({ ...room, ambience: layout.ambience })}
            options={floorOptions}
            onChange={(floor) =>
              stage.setAmbience({ floor, floorColor: FLOOR_COLORS[floor] })
            }
          />
          <div className="field-row">
            <TextField
              label="Cor das paredes"
              type="color"
              value={layout.ambience.wallColor}
              onChange={(wallColor) => stage.setAmbience({ wallColor })}
            />
            <TextField
              label="Cor do piso"
              type="color"
              value={layout.ambience.floorColor}
              onChange={(floorColor) => stage.setAmbience({ floorColor })}
            />
          </div>
          <NumberField
            label="Luz geral"
            hint="1 é a sala original; perto de 0 a sala fica escura e só os focos aparecem."
            value={layout.ambience.ambient}
            min={LIGHT_LIMITS.ambient.min}
            max={LIGHT_LIMITS.ambient.max}
            onChange={(ambient) => stage.setAmbience({ ambient })}
          />
        </div>
      )}
      {unlit.length > 0 && (
        <p className="callout callout-warning" role="status">
          {unlit.length === 1
            ? "Uma obra pode ficar no escuro."
            : `${unlit.length} obras podem ficar no escuro.`}{" "}
          Aponte um foco para ela ou aumente a luz geral. Quem visita também
          pode ligar “Salas mais claras” no painel de acessibilidade.
        </p>
      )}
    </aside>
  );
}
