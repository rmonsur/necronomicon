import Link from "next/link";
import { GrimoirePanel } from "../components/GrimoirePanel";

export default function NotFound() {
  return (
    <GrimoirePanel title="404 · Nothing to exhume">
      <p className="lede">
        We dug here and found no grave. This page was never pre-registered, so no witness will
        testify to it.
      </p>
      <p className="row">
        <Link className="btn" href="/">
          Back to the Tribunal
        </Link>
        <Link className="btn" href="/exhume/">
          Exhume a real npm package instead
        </Link>
      </p>
    </GrimoirePanel>
  );
}
