#!/usr/bin/env node
// Boot the image once, wait for the console to be up in tmux, and save the
// machine's state: the page restores that instead of booting Linux, so the
// visitor waits for a download and not for a kernel.
//
//   node build-state.mjs <v86 package dir> <bios dir> <image dir> <out file>
//
// <image dir> holds fs.json and rootfs/, as written by v86's fs2json.py
// and copy-to-sha256.py. Adapted from v86's tools/docker/alpine/build-state.js.
import path from "node:path";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const [pkg, bios, images, out] = process.argv.slice(2).map((p) => path.resolve(p));
if (!out) {
  console.error("usage: build-state.mjs <v86 package dir> <bios dir> <image dir> <out file>");
  process.exit(2);
}
const { V86 } = await import(pathToFileURL(path.join(pkg, "build/libv86.mjs")).href);

// What the page must use too: a state only restores into the same machine.
const MACHINE = {
  memory_size: 256 * 1024 * 1024,
  vga_memory_size: 8 * 1024 * 1024,
  cmdline: "rw root=host9p rootfstype=9p rootflags=trans=virtio,cache=loose modules=virtio_pci tsc=reliable init_on_free=on console=ttyS0",
};

const started = Date.now();
const emulator = new V86({
  wasm_path: path.join(pkg, "build/v86.wasm"),
  bios: { url: path.join(bios, "seabios.bin") },
  vga_bios: { url: path.join(bios, "vgabios.bin") },
  autostart: true,
  ...MACHINE,
  uart1: true,
  net_device: { type: "virtio", relay_url: "fetch" },
  bzimage_initrd_from_filesystem: true,
  filesystem: { baseurl: path.join(images, "rootfs") + "/", basefs: path.join(images, "fs.json") },
});

const LIMIT_MS = 15 * 60 * 1000;
const watchdog = setTimeout(() => {
  console.error(`no console after ${LIMIT_MS / 60000} min; last output:\n${text.slice(-1500)}`);
  process.exit(1);
}, LIMIT_MS);

let text = "";
let stage = "boot";
emulator.add_listener("serial0-output-byte", (byte) => {
  text += String.fromCharCode(byte);
  if (text.length > 200000) text = text.slice(-50000);
  // The prompt of ~/.zshrc, inside tmux: the directory, then the arrow.
  if (stage === "boot" && text.includes(" ~/tmp ") && text.includes("console")) {
    stage = "settle";
    console.log(`console up after ${Math.round((Date.now() - started) / 1000)} s`);
    // Leading space: zsh keeps such a line out of the history.
    // The address must be in the saved state: the page restores a machine
    // that already holds its lease.
    emulator.serial0_send(" ip -4 -o addr show eth0 | grep -q inet && echo net-up || echo net-DOWN; sleep 1; clear; cat LISEZ-MOI\n");
    setTimeout(async () => {
      const state = await emulator.save_state();
      fs.writeFileSync(out, new Uint8Array(state));
      console.log(`state: ${fs.statSync(out).size} bytes -> ${out}`);
      clearTimeout(watchdog);
      emulator.destroy();
      process.exit(0);
    }, 15000);
  }
});
