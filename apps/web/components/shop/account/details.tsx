"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Icon } from "@/components/fx/icon";
import { useHydrated } from "@/lib/mock/create-store";
import { cities } from "@/lib/mock/settings";
import { updateShopper, useShopper } from "@/lib/mock/stores";
import type { Address } from "@/lib/mock/types";

export function AccountDetails() {
  // The form starts from saved values, so it waits until they are read.
  return useHydrated() ? <DetailsForm /> : null;
}

function DetailsForm() {
  const shopper = useShopper();
  const [editing, setEditing] = useState<Address | null>(null);

  function saveAddress(address: Address) {
    const known = shopper.addresses.some((a) => a.id === address.id);
    updateShopper({
      addresses: known
        ? shopper.addresses.map((a) => (a.id === address.id ? address : a))
        : [...shopper.addresses, address],
    });
    setEditing(null);
    toast.success("Address saved");
  }

  return (
    <div style={{ maxWidth: 760 }}>
      <h2 className="h2" style={{ marginBottom: 24 }}>
        Your details
      </h2>
      <form
        className="stack"
        style={{ gap: 18 }}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const text = (key: string) => String(data.get(key) ?? "").trim();
          updateShopper({ name: text("name"), phone: text("phone"), email: text("email") });
          toast.success("Details saved");
        }}
      >
        <div className="g2">
          <div className="fld">
            <label htmlFor="name">Full name</label>
            <input
              id="name"
              name="name"
              className="in"
              defaultValue={shopper.name}
              required
              autoComplete="name"
            />
          </div>
          <div className="fld">
            <label htmlFor="phone">Phone number</label>
            <input
              id="phone"
              name="phone"
              className="in"
              defaultValue={shopper.phone}
              required
              inputMode="tel"
              autoComplete="tel"
            />
          </div>
        </div>
        <div className="fld">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            name="email"
            type="email"
            className="in"
            defaultValue={shopper.email}
            autoComplete="email"
          />
        </div>
        <button type="submit" className="btn pri" style={{ alignSelf: "flex-start" }}>
          Save changes
        </button>
      </form>

      <h3 className="h3" style={{ margin: "44px 0 18px" }}>
        Saved addresses
      </h3>
      {editing ? (
        <AddressForm
          key={editing.id}
          address={editing}
          onSave={saveAddress}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <div className="g2">
          {shopper.addresses.map((a, i) => (
            <div className="panel stack" key={a.id}>
              <div className="row between">
                <b>{a.label}</b>
                {i === 0 && <span className="tag m">Default</span>}
              </div>
              <p className="mut">
                {a.district}, {a.city}
                <br />
                {a.landmark}
              </p>
              <div className="row" style={{ gap: 20 }}>
                <button
                  type="button"
                  className="link"
                  style={{ minHeight: 44 }}
                  onClick={() => setEditing(a)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="link"
                  style={{ minHeight: 44 }}
                  onClick={() =>
                    updateShopper({ addresses: shopper.addresses.filter((x) => x.id !== a.id) })
                  }
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="panel row"
            style={{
              justifyContent: "center",
              borderStyle: "dashed",
              fontWeight: 700,
              minHeight: 120,
            }}
            onClick={() =>
              setEditing({
                id: `a${Date.now()}`,
                label: "",
                city: cities[0],
                district: "",
                landmark: "",
              })
            }
          >
            <Icon name="plus" />
            Add an address
          </button>
        </div>
      )}
    </div>
  );
}

function AddressForm({
  address,
  onSave,
  onCancel,
}: {
  address: Address;
  onSave: (address: Address) => void;
  onCancel: () => void;
}) {
  return (
    <form
      className="panel stack"
      style={{ gap: 18 }}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const text = (key: string) => String(data.get(key) ?? "").trim();
        onSave({
          id: address.id,
          label: text("label"),
          city: text("city"),
          district: text("district"),
          landmark: text("landmark"),
        });
      }}
    >
      <div className="g2">
        <div className="fld">
          <label htmlFor="address-label">Name this address</label>
          <input
            id="address-label"
            name="label"
            className="in"
            placeholder="Home, work, shop"
            defaultValue={address.label}
            required
            autoFocus
          />
        </div>
        <div className="fld">
          <label htmlFor="address-city">City</label>
          <select id="address-city" name="city" className="in" defaultValue={address.city}>
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="fld">
          <label htmlFor="address-district">District</label>
          <input
            id="address-district"
            name="district"
            className="in"
            defaultValue={address.district}
            required
          />
        </div>
        <div className="fld">
          <label htmlFor="address-landmark">Nearest landmark</label>
          <input
            id="address-landmark"
            name="landmark"
            className="in"
            defaultValue={address.landmark}
            required
          />
        </div>
      </div>
      <div className="row wr">
        <button type="submit" className="btn pri">
          Save address
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
