import { useState } from "react";
import { ArrowLeft, FlaskConical, Heart, MessageCircle } from "lucide-react";
import { DONATION_PIX, pixCode } from "../../domain/pix";
import {
  interestLink,
  SHOP_CONTACT,
  SHOP_ITEMS,
  SHOP_SHELVES,
  shopPrice,
  type ShopContact,
  type ShopItem,
} from "../../domain/shop";
import CopyButton from "./CopyButton";
import QrCode from "./QrCode";
import VisitDialog from "./VisitDialog";

export type ShopView = "all" | "donate" | ShopItem;

// Nothing is for sale yet: whoever asks for a piece knows it beforehand.
const Trial = () => (
  <p className="shop-trial">
    <FlaskConical size={18} aria-hidden="true" />
    <span>
      <b>Lojinha em teste.</b> Ainda é uma experiência: as peças não estão
      prontas e os valores podem mudar. Mas você já pode dizer do que gostou.
    </span>
  </p>
);

// How to help the museum, with the person's own bank.
function Donate() {
  const code = pixCode(DONATION_PIX);
  return (
    <>
      <small>LOJINHA</small>
      <h2>Apoie o museu</h2>
      <p>
        Visitar é de graça, e vai continuar assim. Quem quiser pode doar
        qualquer valor para ajudar a manter o museu no ar e a receber novas
        pessoas artistas.
      </p>
      <div className="desk-pix">
        <QrCode text={code} label="QR Code do Pix do museu" />
        <div>
          <p>
            <b>Doe com Pix.</b> Aponte a câmera do aplicativo do seu banco para
            o código, ou copie e cole no Pix. O valor é você quem escolhe.
          </p>
          <CopyButton text={code} label="Copiar o código Pix" />
          <p className="desk-note">
            Chave (CNPJ): {DONATION_PIX.shown}
            <br />
            Quem recebe: {DONATION_PIX.holder}. Confira o nome no seu banco
            antes de confirmar.
          </p>
        </div>
      </div>
    </>
  );
}

function Piece({ item, contact }: { item: ShopItem; contact?: ShopContact }) {
  const [shown, setShown] = useState(item.photos[0]);
  const shelf = SHOP_SHELVES.find((s) => s.value === item.shelf)!;
  return (
    <div className="shop-piece">
      <div>
        <img className="shop-picture" src={shown.image} alt={shown.alt} />
        {item.photos.length > 1 && (
          <ul className="shop-photos">
            {item.photos.map((photo) => (
              <li key={photo.image}>
                <button
                  aria-pressed={photo === shown}
                  onClick={() => setShown(photo)}
                >
                  <img src={photo.image} alt="" />
                  <span>{photo.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <small>{shelf.label.toUpperCase()}</small>
        <h2>{item.name}</h2>
        <p className="shop-price">
          <b>{shopPrice(item)}</b>
          {item.price !== undefined && " · valor simbólico, por enquanto"}
        </p>
        <p>{item.text}</p>
        <Trial />
        {contact ? (
          <>
            <a
              className="primary"
              href={interestLink(item, shown, contact)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={17} aria-hidden="true" /> Tenho interesse
            </a>
            <p className="desk-note">
              {"whatsapp" in contact
                ? "Abre o WhatsApp com a mensagem pronta para o museu. Nada é cobrado, e você não assume compromisso."
                : "Abre seu e-mail com a mensagem pronta para o museu. Nada é cobrado, e você não assume compromisso."}
            </p>
          </>
        ) : (
          <p className="desk-note">
            As encomendas pelo WhatsApp do museu abrem em breve.
          </p>
        )}
        <p className="desk-note">
          As imagens mostram como a peça deve ficar. {shelf.goesTo}
        </p>
      </div>
    </div>
  );
}

// The museum's shop: everything there is, one piece, or how to help.
export default function ShopDialog({
  initial = "all",
  contact = SHOP_CONTACT,
  onClose,
}: {
  initial?: ShopView;
  contact?: ShopContact;
  onClose: () => void;
}) {
  const [view, setView] = useState<ShopView>(initial);
  return (
    <VisitDialog label="Lojinha" className="modal-shop" onClose={onClose}>
      {view === "all" ? (
        <>
          <small>RECEPÇÃO</small>
          <h2>Lojinha</h2>
          <p>
            Peças que o museu quer fazer, com valores simbólicos por enquanto.{" "}
            {contact
              ? "Escolha uma e avise o museu pelo botão “Tenho interesse”."
              : "As encomendas pelo WhatsApp do museu abrem em breve."}
          </p>
          <Trial />
          {SHOP_SHELVES.map(({ value, label, goesTo }) => (
            <section key={value}>
              <h3>{label}</h3>
              <p className="desk-note">{goesTo}</p>
              <ul className="shop-items">
                {SHOP_ITEMS.filter((item) => item.shelf === value).map(
                  (item) => (
                    <li key={item.id}>
                      <button onClick={() => setView(item)}>
                        <img src={item.photos[0].image} alt="" loading="lazy" />
                        <b>{item.name}</b>
                        <span>{shopPrice(item)}</span>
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
      ) : (
        <>
          {view === "donate" ? (
            <Donate />
          ) : (
            <Piece key={view.id} item={view} contact={contact} />
          )}
          <button
            className="link-button desk-back"
            onClick={() => setView("all")}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Ver toda a lojinha
          </button>
        </>
      )}
    </VisitDialog>
  );
}
