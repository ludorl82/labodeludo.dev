# The console, as a 32-bit Alpine that boots in the visitor's browser (v86).
#
# NOT the console's own image (ludorl82/console is Ubuntu, 64-bit, 430 MB):
# the same configuration files, from ludorl82/.shell-configs, on binaries small
# enough to download and slow-CPU-friendly enough to emulate. Built by
# .github/workflows/v86-image.yml, which exports this image's filesystem and
# serves it to the emulator over 9p.
#
# Follows v86's own tools/docker/alpine recipe for the parts that make it boot.
FROM docker.io/i386/alpine:3.21

# linux-virt: the small kernel, with virtio and 9p as modules.
RUN apk add --no-cache openrc alpine-base agetty alpine-conf linux-virt linux-firmware-none \
      tmux zsh less ncurses-terminfo-base

# The console's tmux theme. Only the theme files are kept.
ARG THEMEPACK_REF=7c59902f64dcd7ea356e891274b21144d1ea5948
RUN apk add --no-cache --virtual .fetch git && \
    git clone -q https://github.com/jimeh/tmux-themepack /tmp/themepack && \
    git -C /tmp/themepack checkout -q "$THEMEPACK_REF" && \
    mkdir -p /root/.tmux/plugins/tmux-themepack && \
    cp -r /tmp/themepack/powerline /tmp/themepack/README.md /root/.tmux/plugins/tmux-themepack/ && \
    rm -rf /tmp/themepack && apk del .fetch

# Autologin as root on the screen and on the serial line the page listens to.
RUN sed -i 's/getty 38400 tty1/agetty --autologin root tty1 linux/' /etc/inittab && \
    echo 'ttyS0::respawn:/sbin/agetty --autologin root -s ttyS0 115200 xterm-256color' >> /etc/inittab && \
    echo 'root:' | chpasswd && \
    sed -i 's#^root:\(.*\):/bin/ash$#root:\1:/bin/zsh#; s#^root:\(.*\):/bin/sh$#root:\1:/bin/zsh#' /etc/passwd && \
    setup-hostname labo

RUN for i in devfs dmesg mdev hwdrivers; do rc-update add $i sysinit; done && \
    for i in hwclock modules sysctl hostname bootmisc; do rc-update add $i boot; done && \
    rc-update add killprocs shutdown

# The console's own files, checked out next to this Dockerfile by the workflow
# (ludorl82/.shell-configs at a pinned commit), then what this image adds.
COPY shell-configs/.console.tmux.conf /root/.tmux/tmux.conf
COPY shell-configs/.console.tmux.keys.conf /root/.tmux/tmux.keys.conf
COPY home/ /root/
RUN ln -sf /root/.tmux/tmux.conf /root/.tmux.conf && \
    mkdir -p /root/.tmux/tmux-yank /root/.shell-scripts/scripts && \
    printf '#!/bin/sh\nexit 0\n' > /root/.tmux/tmux-yank/yank.tmux && \
    printf '#!/bin/sh\ncat >/dev/null\n' > /root/.shell-scripts/scripts/yank.sh && \
    chmod +x /root/.tmux/tmux-yank/yank.tmux /root/.shell-scripts/scripts/yank.sh

# The page's side channel, on the second serial port. A serial line has no
# window size of its own, so the page writes "<cols> <rows>" there and this
# sets it on the console's line, which is what makes tmux redraw at the size
# of the visitor's terminal. Digits only; anything else is ignored.
RUN mkdir -p /etc/local.d && printf '%s\n' \
      '#!/bin/sh' \
      '(' \
      '  while :; do' \
      '    while read -r cols rows; do' \
      '      case "$cols$rows" in ""|*[!0-9]*) continue ;; esac' \
      '      stty -F /dev/ttyS0 cols "$cols" rows "$rows"' \
      '    done < /dev/ttyS1' \
      '    sleep 1' \
      '  done' \
      ') >/dev/null 2>&1 &' \
      > /etc/local.d/page-channel.start && \
    chmod +x /etc/local.d/page-channel.start && rc-update add local default

# An initramfs that can mount the 9p root.
RUN mkinitfs -F "base virtio 9p" "$(cat /usr/share/kernel/virt/kernel.release)"
