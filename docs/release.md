# SysML v2 diagram release kit

The kit contains a private ESM package and a separate example application.
The files require no registry account for the diagram library.

## Check the files

Run `sha256sum -c SHA256SUMS` in the extracted directory before installation.
Compare the original archive checksum with a trusted copy from the supplier.
Checksums detect changes to the files. They do not identify the supplier.

## Install the library

1. Copy the library archive with the `.tgz` extension into your application directory.
2. Run `pnpm add ./<archive-name>.tgz`. Replace the placeholder with the archive name.
3. Install the peers for your use case. See the [library guide](library.md).

## Try the host

Open [host.html](host.html) to use the small example offline.
Open [preview.html](preview.html) for the full prototype.
Follow the [host instructions](host/README.md) to build the example or render its diagram in Node.
Keep the supplied archive next to the host directory. The lockfile refers to that relative path.

## Check compatibility

Compare `public-api.snapshot.txt` with your previous release.
See [the changelog](CHANGELOG.md) and [notation coverage](notation-coverage.md).
Import the [example document](example.sysml-diagram.json) in the prototype or open the [static SVG](example.svg).
