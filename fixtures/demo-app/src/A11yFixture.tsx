export function A11yFixture({ defect }: { defect: string }) {
  return (
    <section className="a11y-fixture" data-testid="a11y-fixture">
      {defect === "label" && <input type="text" />}
      {defect === "contrast" && (
        <p style={{ color: "#a9aaa6", background: "#ffffff", margin: 0 }}>
          Insufficient contrast
        </p>
      )}
      {defect === "focus" && (
        <div className="a11y-scroll">
          <p>
            Scrollable fixture content that extends beyond its visible region.
          </p>
          <p>Additional content without a keyboard-focusable element.</p>
        </div>
      )}
      {defect === "keyboard" && (
        <button type="button">
          Parent action
          <a href="/?mode=a11y_bug&defect=keyboard">Nested link</a>
        </button>
      )}
      {defect === "dialog" && (
        <div role="dialog">
          <p>Dialog content</p>
        </div>
      )}
      {defect === "semantics" && <div role="checkbox">Fixture option</div>}
    </section>
  );
}
