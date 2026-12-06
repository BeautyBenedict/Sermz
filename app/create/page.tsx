import { CreateLink } from "@/components/CreateLink";

export const metadata = { title: "Create a payment link | Sermz" };

export default function CreatePage() {
  return (
    <main>
      <div className="narrow">
        <h1 className="page-title">Create a payment link</h1>
        <p className="page-lede">
          Set the price in naira. Your customer pays with any token and you
          receive USDC.
        </p>
        <CreateLink />
      </div>
    </main>
  );
}
