import { useState } from "react";
import { ArrowLeft, Heart, MessageCircle } from "lucide-react";
import {
  DONATION_PIX,
  interestLink,
  SHOP_CONTACT,
  SHOP_ITEMS,
  SHOP_SHELVES,
  type ShopContact,
  type ShopItem,
} from "../../domain/shop";
import CopyButton from "./CopyButton";
import VisitDialog from "./VisitDialog";
export type ShopView = "all" | "donate" | ShopItem;
// The museum's shop: everything there is, one piece, or how to help.
export default function ShopDialog({
  initial = "all",
  contact = SHOP_CONTACT,
  pix = DONATION_PIX,
  onClose,
}: {
  initial?: ShopView;
  contact?: ShopContact;
  pix?: string;
  onClose: () => void;
}) {
  const [view, setView] = useState<ShopView>(initial);
  const back = (
    <button className="link-button desk-back" onClick={() => setView("all")}>
      <ArrowLeft size={16} aria-hidden="true" /> Ver toda a lojinha
    </button>
  );
  const content = () => {
    if (view === "donate")
      return (
        <>
          <small>LOJINHA</small>
          <h2>Apoie o museu</h2>
          <p>
            Visitar é de graça, e vai continuar assim. Quem quiser pode doar
            qualquer valor para ajudar a manter o museu no ar e a receber novas
            pessoas artistas.
          </p>
          {pix ? (
            <p className="desk-pix">
              <b>Pix do museu</b>
              <code>{pix}</code>
              <CopyButton text={pix} label="Copiar o Pix" />
            </p>
          ) : (
            <p className="desk-note">
              As doações abrem em breve: o museu ainda está preparando o Pix.
            </p>
          )}
          {back}
        </>
      );
    if (view === "all")
      return (
        <>
          <small>RECEPÇÃO</small>
          <h2>Lojinha</h2>
          <p>
            A lojinha está começando: as peças são ideias do que vem por aí.{" "}
            {contact
              ? "Diga do que você gostou, e o museu combina o resto com você."
              : "Em breve vai dar para dizer do que você gostou e combinar direto com o museu."}
          </p>
          {SHOP_SHELVES.map(({ value, label, goesTo }) => (
            <section key={value}>
              <h3>{label}</h3>
              <p className="desk-note">{goesTo}</p>
              <ul className="shop-items">
                {SHOP_ITEMS.filter((item) => item.shelf === value).map(
                  (item) => (
                    <li key={item.id}>
                      <button onClick={() => setView(item)}>
                        <img src={item.image} alt="" loading="lazy" />
                        <b>{item.name}</b>
                      </button>
                    </li>
                  ),
                )}
              </ul>
            </section>
          ))}
          <button className="outline" onClick={() => setView("donate")}>
            <Heart size={17} aria-hidden="true" /> Apoiar com uma doação
          </button>
        </>
      );
    const shelf = SHOP_SHELVES.find((s) => s.value === view.shelf)!;
    return (
      <>
        <img className="shop-picture" src={view.image} alt={view.alt} />
        <small>{shelf.label.toUpperCase()}</small>
        <h2>{view.name}</h2>
        <p>{view.text}</p>
        <p className="desk-note">Preço a definir. {shelf.goesTo}</p>
        {contact ? (
          <>
            <a
              className="primary"
              href={interestLink(view.name, contact)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={17} aria-hidden="true" /> Tenho interesse
            </a>
            <p className="desk-note">
              {"whatsapp" in contact
                ? "Abre o WhatsApp do museu com a mensagem pronta."
                : "Abre seu e-mail com a mensagem pronta."}
            </p>
          </>
        ) : (
          <p className="desk-note">
            O contato da lojinha ainda está sendo preparado. Volte em breve.
          </p>
        )}
        {back}
      </>
    );
  };
  return (
    <VisitDialog label="Lojinha" className="modal-shop" onClose={onClose}>
      {content()}
    </VisitDialog>
  );
}
