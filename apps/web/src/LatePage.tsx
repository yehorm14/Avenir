import { Component, Suspense, type ReactNode } from "react";
import { Notice } from "./ui";

/** Holds a page whose code loads when it is opened. A browser may remember a failed load, and a new
 *  release replaces the files, so trying again loads the whole app; the address and the plan are kept. */
export default class LatePage extends Component<
  {
    children: ReactNode;
    /** Names a part of a page, such as "The chatbot", when it is not a whole page. */
    part?: string;
  },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });

  render() {
    const { children, part } = this.props;
    const again = (
      <button className="act" onClick={() => window.location.reload()}>
        Try again
      </button>
    );
    if (this.state.failed && part)
      return (
        <div role="alert">
          <p>{part} did not load. Check your connection and try again.</p>
          <div className="acts">{again}</div>
        </div>
      );
    if (this.state.failed)
      return (
        <div className="padded" role="alert">
          <Notice
            title="This page did not load"
            text="Check your connection and try again. Your choices are kept."
          >
            {again}
          </Notice>
        </div>
      );
    return (
      <Suspense
        fallback={
          part ? (
            <p role="status">Loading…</p>
          ) : (
            <p className="padded wait" role="status">
              Loading the page…
            </p>
          )
        }
      >
        {children}
      </Suspense>
    );
  }
}
