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
    mkdir -p /home/visiteur/.tmux/plugins/tmux-themepack && \
    cp -r /tmp/themepack/powerline /tmp/themepack/README.md /home/visiteur/.tmux/plugins/tmux-themepack/ && \
    rm -rf /tmp/themepack && apk del .fetch

# Autologin, as an unprivileged visitor on the serial line the page listens
# to (root stays on the emulated screen, which the page does not show).
RUN sed -i 's/getty 38400 tty1/agetty --autologin root tty1 linux/' /etc/inittab && \
    echo 'ttyS0::respawn:/sbin/agetty --autologin visiteur -s ttyS0 115200 xterm-256color' >> /etc/inittab && \
    adduser -D -s /bin/zsh visiteur && passwd -d visiteur && \
    echo 'root:' | chpasswd && \
    setup-hostname labo

RUN for i in devfs dmesg mdev hwdrivers; do rc-update add $i sysinit; done && \
    for i in hwclock modules sysctl hostname bootmisc; do rc-update add $i boot; done && \
    rc-update add killprocs shutdown

# The console's own files, checked out next to this Dockerfile by the workflow
# (ludorl82/.shell-configs at a pinned commit), then what this image adds.
COPY shell-configs/.console.tmux.conf /home/visiteur/.tmux/tmux.conf
COPY shell-configs/.console.tmux.keys.conf /home/visiteur/.tmux/tmux.keys.conf
COPY home/ /home/visiteur/
RUN cd /home/visiteur && ln -sf .tmux/tmux.conf .tmux.conf && \
    mkdir -p .tmux/tmux-yank .shell-scripts/scripts && \
    printf '#!/bin/sh\nexit 0\n' > .tmux/tmux-yank/yank.tmux && \
    printf '#!/bin/sh\ncat >/dev/null\n' > .shell-scripts/scripts/yank.sh && \
    chmod +x .tmux/tmux-yank/yank.tmux .shell-scripts/scripts/yank.sh && \
    chown -R visiteur:visiteur /home/visiteur

# The page's side channel, on the second serial port. A serial line has no
# window size of its own, so the page writes "<cols> <rows>" there and this
# sets it on the console's line, which is what makes tmux redraw at the size
# of the visitor's terminal. Digits only; anything else is ignored. It also
# sets the host name: Docker owns /etc/hostname while the image is built.
RUN mkdir -p /etc/local.d && printf '%s\n' \
      '#!/bin/sh' \
      'hostname labo' \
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
