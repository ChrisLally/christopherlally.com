import { reduced } from "./scene/camera";

// Compare local calendar dates without counting 23- or 25-hour days as fractions.
function localDay(date: Date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
}

export function mountTimeline(render: (date: Date) => void) {
  const dial = document.querySelector<HTMLElement>(".dial")!;
  const ticks = dial.querySelector<HTMLElement>(".ticks")!;
  const dayOffset = dial.querySelector<HTMLElement>(".day-offset")!;
  const playback = document.querySelector<HTMLButtonElement>(".playback")!;
  const live = document.querySelector<HTMLButtonElement>(".reset")!;
  const playSpeed = 1440 / 36_000; // one day in 36 seconds
  let playing = false;
  let timer: number;
  let frame = 0;
  let shown = 0; // minutes from live time
  let previous = 0;

  // One large tick per hour. Keep time unwrapped so repeated swipes can
  // carry the scene through midnight without reversing the animation.
  const minutesPerPixel = 60 / 40;
  const maxSpeed = 0.48; // minutes per millisecond, one day in three seconds
  const acceleration = maxSpeed / 160;
  const maxLead = maxSpeed * 260;
  let target = 0;
  let velocity = 0;
  let drag:
    | { id: number; x: number; y: number; vertical?: boolean; time: number; speed: number }
    | undefined;

  function setPlaying(active: boolean) {
    if (playing === active) {
      return;
    }
    playing = active;
    playback.classList.toggle("playing", playing);
    playback.title = playing ? "Pause" : "Play";
    playback.setAttribute("aria-label", playback.title);
    // Drop any remaining flick on play. On pause the dial eases into
    // the last playback target using the same braking as manual scroll.
    if (playing) {
      target = shown;
      velocity = 0;
      live.disabled = false;
    }
    update();
  }

  playback.onclick = () => setPlaying(!playing);

  function scrollTime(delta: number) {
    if (!delta) {
      return;
    }
    setPlaying(false);
    // Discard excess travel from large wheel bursts and stale input on reversal.
    if ((target - shown) * delta < 0) {
      target = shown;
    }
    target += delta;
    if (!reduced.matches) {
      target = Math.max(shown - maxLead, Math.min(shown + maxLead, target));
    }
    update();
  }

  function showDay(label: string) {
    if (dayOffset.textContent === label) {
      return;
    }

    const fade = { duration: 220, easing: "ease-in-out" };
    if (dayOffset.textContent && !reduced.matches) {
      // Let the previous number fade from its current opacity, even on reversal.
      const outgoing = document.createElement("span");
      outgoing.className = dayOffset.className;
      outgoing.setAttribute("aria-hidden", "true");
      outgoing.textContent = dayOffset.textContent;
      const opacity = getComputedStyle(dayOffset).opacity;
      dayOffset.after(outgoing);
      outgoing.animate([{ opacity }, { opacity: 0 }], fade).onfinish = () => outgoing.remove();
    }
    dayOffset.textContent = label;
    ticks.classList.toggle("show-day", Boolean(label));
    if (label) {
      ticks.style.setProperty("--day-gap", `${label.length * 4 + 6}px`);
      if (!reduced.matches) {
        dayOffset.animate([{ opacity: 0 }, { opacity: 1 }], fade);
      }
    }
  }

  function step(now: number) {
    const elapsed = Math.min(64, now - (previous || now - 16));
    previous = now;
    if (playing) {
      target += playSpeed * elapsed;
    }
    if (reduced.matches) {
      shown = target;
      velocity = 0;
    } else {
      // Brake as we approach the selected time. Small substeps keep the
      // acceleration and stopping distance consistent across refresh rates.
      for (let remaining = elapsed; remaining > 0; remaining -= 8) {
        const dt = Math.min(8, remaining);
        const gap = target - shown;
        const distance = Math.abs(gap);
        // Leave braking headroom for the final ease into the selected minute.
        const brakingSpeed = Math.sqrt(2 * acceleration * 0.72 * distance);
        const desired = Math.sign(gap) * Math.min(maxSpeed, brakingSpeed, distance / 48);
        const change = acceleration * dt;
        velocity += Math.max(-change, Math.min(change, desired - velocity));
        shown += velocity * dt;
        if (Math.abs(target - shown) < 0.05 && Math.abs(velocity) < 0.001) {
          shown = target;
          velocity = 0;
          break;
        }
      }
    }
    const today = new Date();
    const date = new Date(today.getTime() + shown * 60_000);
    const days = localDay(date) - localDay(today);
    showDay(days === 0 ? "" : days > 0 ? `+${days}` : `−${-days}`);
    render(date);
    const value = Math.round(shown);
    ticks.style.setProperty("--offset", `${-shown / minutesPerPixel}px`);
    dial.setAttribute("aria-valuemin", String(value - 720));
    dial.setAttribute("aria-valuemax", String(value + 720));
    dial.setAttribute("aria-valuenow", String(value));
    const clocks = Array.from(document.querySelectorAll(".clock"), (clock) => clock.textContent);
    if (days) {
      const count = Math.abs(days);
      clocks.push(`${count} day${count === 1 ? "" : "s"} ${days > 0 ? "ahead" : "back"}`);
    }
    dial.setAttribute("aria-valuetext", clocks.join(", "));
    live.disabled = !playing && !target && !velocity;
    if (!playing && shown === target && !velocity) {
      frame = 0;
      previous = 0;
      timer = window.setTimeout(update, 10_000);
    } else {
      frame = requestAnimationFrame(step);
    }
  }

  function update() {
    clearTimeout(timer);
    if (!frame) {
      frame = requestAnimationFrame(step);
    }
  }

  const gestures = new AbortController();
  const { signal } = gestures;
  document.body.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isPrimary || event.button !== 0) {
        return;
      }
      if (event.target !== document.body && event.target !== dial) {
        return;
      }
      event.preventDefault();
      dial.classList.add("pointer-focus");
      if (event.target === dial && event.pointerType !== "touch") {
        dial.focus({ preventScroll: true });
      }
      // Keep the dial under the pointer throughout a drag, even beyond its bounds.
      const capture = event.target === dial ? dial : document.body;
      capture.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        time: event.timeStamp,
        speed: 0,
      };
      if (playing) {
        // Elsewhere, playback stops once the press turns into a drag.
        if (event.target === dial) {
          setPlaying(false);
        }
      } else {
        target = shown;
        velocity = 0;
      }
    },
    { signal },
  );
  document.body.addEventListener(
    "pointermove",
    (event) => {
      if (drag?.id !== event.pointerId) {
        return;
      }
      const dx = drag.x - event.clientX;
      const dy = drag.y - event.clientY;
      // Lock each swipe to its initial direction so diagonal jitter cannot
      // reverse the dial partway through a gesture.
      if (drag.vertical === undefined) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 3) {
          return;
        }
        drag.vertical = Math.abs(dy) > Math.abs(dx);
        document.body.classList.add("dragging-time");
      }
      const delta = (drag.vertical ? dy : dx) * minutesPerPixel;
      const elapsed = Math.max(8, event.timeStamp - drag.time);
      scrollTime(delta);
      drag.speed = Math.max(-maxSpeed, Math.min(maxSpeed, delta / elapsed));
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.time = event.timeStamp;
    },
    { signal },
  );
  function release(event: PointerEvent) {
    if (drag?.id !== event.pointerId) {
      return;
    }
    if (event.type === "pointerup" && event.timeStamp - drag.time < 70 && !reduced.matches) {
      scrollTime(drag.speed * 100);
    }
    document.body.classList.remove("dragging-time");
    drag = undefined;
    update();
  }
  document.body.addEventListener("pointerup", release, { signal });
  document.body.addEventListener("pointercancel", release, { signal });
  document.body.addEventListener("lostpointercapture", release, { signal });
  window.addEventListener(
    "wheel",
    (event) => {
      if (
        event.ctrlKey ||
        drag ||
        (event.target !== document.body &&
          !(event.target instanceof Element && event.target.closest(".timeline")))
      ) {
        return;
      }
      event.preventDefault();
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      const wheelMinutes = event.deltaMode === 0 ? minutesPerPixel / 3 : 5;
      scrollTime(delta * wheelMinutes);
    },
    { passive: false, signal },
  );
  dial.onblur = () => dial.classList.remove("pointer-focus");
  live.onclick = (event) => {
    setPlaying(false);
    velocity = 0;
    shown -= Math.round(shown / 1440) * 1440;
    target = 0;
    update();
    dial.classList.toggle("pointer-focus", event.detail > 0);
    dial.focus();
  };
  dial.onkeydown = (event) => {
    dial.classList.remove("pointer-focus");
    const moves: Record<string, number> = {
      ArrowRight: 5,
      ArrowUp: 5,
      ArrowLeft: -5,
      ArrowDown: -5,
      PageUp: 60,
      PageDown: -60,
    };
    if (event.key === "Escape" || event.key === "Home") {
      event.preventDefault();
      live.click();
    } else if (Object.hasOwn(moves, event.key)) {
      event.preventDefault();
      velocity = 0;
      setPlaying(false);
      target = Math.round(target) + moves[event.key];
      update();
    }
  };
  update();
  return () => {
    clearTimeout(timer);
    gestures.abort();
    document.body.classList.remove("dragging-time");
    cancelAnimationFrame(frame);
    dial.onkeydown = dial.onblur = playback.onclick = live.onclick = null;
  };
}
