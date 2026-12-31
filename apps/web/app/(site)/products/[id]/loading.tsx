export default function ProductLoading() {
  return (
    <section className="wrap" style={{ paddingBlock: "28px 64px" }} role="status">
      <span className="sr">Loading the product</span>
      <div className="pdp">
        <div className="stagep" style={{ background: "#F4F6FB" }} />
      </div>
    </section>
  );
}
