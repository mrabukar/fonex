import type { PaymentMethod } from "@fonex/shared";
import { Icon } from "./icon";

/** Only official logos. The others show an icon until we have the real files. */
const logos: Partial<Record<PaymentMethod, string>> = {
  evc_plus: "/pay/evc-plus.svg",
  premier_wallet: "/pay/premier-wallet.jpg",
};

export function WalletMark({ method, size = 40 }: { method: PaymentMethod; size?: number }) {
  const logo = logos[method];
  return (
    <span className="wallet-mark" style={{ width: size, height: size }} aria-hidden="true">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" width={size} height={size} />
      ) : (
        <Icon
          name={method === "on_delivery" ? "truck" : method === "card" ? "card" : "phone"}
          size={Math.round(size * 0.55)}
        />
      )}
    </span>
  );
}
