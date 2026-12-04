import Link from "next/link";
import { GrimoirePanel } from "../components/GrimoirePanel";
import { Shovel } from "../components/icons";

export default function NotFound() {
  return (
    <GrimoirePanel title="404 · Nothing to exhume" icon={<Shovel size={22} />}>
      <p className="lede">
        We dug here and found no grave. This page was never pre-registered, so no witness will
        testify to it.
      </p>
      <p className="row">
        <Link className="btn" href="/tribunal/">
          Back to the Tribunal
        </Link>
        <Link className="btn" href="/">
          Exhume a real npm package instead
        </Link>
      </p>
    </GrimoirePanel>
  );
}
