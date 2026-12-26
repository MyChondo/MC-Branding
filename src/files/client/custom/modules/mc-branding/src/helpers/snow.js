const STEP = 2;
const MAX_BALL = 24;
const MAX_BALLS = 8;

/** The snow does not take a press on these elements. */
const CONTROLS = '#login, a, button, input, select, textarea, label, .modal, .popover, .notify';

/** Frames slower than this for a few seconds: fewer flakes, then no snow. */
const SLOW_FRAME = 55;
const SLOW_CHECK = 90;

/**
 * Snow on a canvas behind the page. Own implementation.
 *
 * Behind the page (z-index -1): flakes and the ground snow.
 * In front of it, on the login page only: the drift on the login panel and the snowballs.
 * Both canvases ignore the pointer, so clicks go to the page.
 */
export default class Snow {

    /**
     * @param {{drift?: boolean, picture?: boolean}} [options]
     *   drift: snow on the login panel and snowballs; picture: there is a picture behind the snow.
     */
    constructor({drift = false, picture = false} = {}) {
        this.drift = drift;
        this.picture = picture;

        this.flakes = [];
        this.eddies = [];
        this.crumbs = [];
        this.balls = [];
        this.time = 0;
        this.fill = .5;
        this.density = 1;
        this.slow = {count: 0, sum: 0};

        this.abort = new AbortController();

        try {
            this.start();
        } catch (e) {
            // No canvas: a privacy tool blocks it or the memory is over.
            this.destroy();

            throw e;
        }
    }

    start() {
        const {drift} = this;

        this.back = this.createCanvas('branding-snow');
        this.b = getContext(this.back);

        const {signal} = this.abort;
        const passive = {passive: true, signal};

        window.addEventListener('resize', () => this.layout(), passive);
        window.addEventListener('pointermove', e => this.move(e), passive);

        if (drift) {
            this.front = this.createCanvas('branding-snow branding-snow-front');
            this.f = getContext(this.front);

            window.addEventListener('scroll', () => this.placeCard(), {capture: true, ...passive});
            window.addEventListener('pointerdown', e => this.press(e), {signal});
            window.addEventListener('pointerup', () => this.release(), passive);
            window.addEventListener('pointercancel', () => this.release(), passive);
            // A drag of a snowball must not take the focus from a field or scroll the page.
            window.addEventListener('mousedown', e => this.held && e.preventDefault(), {signal});
            window.addEventListener('touchmove', e => this.held && e.preventDefault(), {passive: false, signal});

            this.observer = new ResizeObserver(() => this.placeCard());
        }

        this.tick = this.tick.bind(this);

        this.setLook();
        this.layout();

        this.last = performance.now();
        this.frame = requestAnimationFrame(this.tick);
    }

    destroy() {
        cancelAnimationFrame(this.frame);

        this.stopped = true;
        this.abort.abort();
        this.observer?.disconnect();
        this.setCursor('');

        this.back?.remove();
        this.front?.remove();
    }

    createCanvas(className) {
        const canvas = document.createElement('canvas');

        canvas.className = className;
        canvas.setAttribute('aria-hidden', 'true');
        // Not to the body: core clears it when the login page and the CRM change.
        document.documentElement.append(canvas);

        return canvas;
    }

    /**
     * White snow on a dark page or a picture, blue on a light page.
     */
    setLook() {
        const dark = isPageDark();

        if (this.look && this.dark === dark) {
            return;
        }

        this.dark = dark;

        this.look = dark || this.picture ?
            {flake: '#fff', far: .45, near: .8, size: 1.05, speed: 1, area: 8000, body: '#eef0f2', dot: '139,150,166'} :
            {flake: '#a6c2e4', far: .9, near: 1, size: 1.26, speed: 1.66, area: 5000, body: '#fff', dot: '128,168,220'};

        if (this.picture) {
            Object.assign(this.look, {body: '#fff', dot: '128,168,220'});
        }

        this.bake();
    }

    /**
     * Irregular flakes, drawn once and then stamped. A grainy shade for the drifts.
     */
    bake() {
        this.sprites = Array.from({length: 8}, (_, n) => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 32;

            const g = getContext(canvas);
            g.fillStyle = this.look.flake;
            g.translate(16, 16);
            g.beginPath();

            for (let a = 0; a < 6.28; a += .35) {
                const r = 10 * (1 + .22 * Math.sin(2 * a + n * 1.7) + .14 * Math.sin(3 * a + n * 2.9));

                g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }

            g.fill();

            return canvas;
        });

        const tile = document.createElement('canvas');
        tile.width = tile.height = 160;

        const g = getContext(tile);
        g.fillStyle = `rgba(${this.look.dot},.36)`;

        for (let i = 0; i < 2600; i++) {
            g.fillRect(Math.random() * 160, Math.random() * 160, 1.1, 1.1);
        }

        this.grain = this.b.createPattern(tile, 'repeat');
    }

    layout() {
        this.W = document.documentElement.clientWidth;
        this.H = window.innerHeight;

        // Sharp drifts on the login page. In the CRM only small flakes, so fewer pixels are enough.
        const ratio = this.drift ? Math.min(window.devicePixelRatio || 1, 2) : 1;

        for (const g of [this.b, this.f]) {
            if (!g) {
                continue;
            }

            g.canvas.width = this.W * ratio;
            g.canvas.height = this.H * ratio;
            g.canvas.style.width = `${this.W}px`;
            g.canvas.style.height = `${this.H}px`;
            g.setTransform(ratio, 0, 0, ratio, 0, 0);
        }

        if (this.drift) {
            this.dunes = Array.from({length: Math.ceil(this.W / 8) + 1}, (_, i) => this.getDune(i * 8 / this.W));
        }

        this.placeCard();
        this.setFlakes();
    }

    setFlakes() {
        const count = Math.min(420, Math.round(this.W * this.H / this.look.area * this.density));

        while (this.flakes.length < count) {
            this.flakes.push(this.createFlake(Math.random() * this.H));
        }

        this.flakes.length = count;
    }

    /**
     * Find the login panel. It moves on scroll and is another element on the two-factor step.
     */
    placeCard() {
        if (!this.drift) {
            return;
        }

        const card = document.getElementById('login');

        if (card !== this.card) {
            this.observer.disconnect();
            this.card = card;

            if (card) {
                this.observer.observe(card);
            }
        }

        if (!card) {
            this.box = null;

            return;
        }

        const rect = card.getBoundingClientRect();
        const width = Math.round(rect.width);

        this.box = {x: rect.left, y: rect.top, w: width, h: rect.height};

        const count = Math.floor(width / STEP) + 1;

        if (this.pile?.length !== count) {
            this.full = Array.from({length: count}, (_, i) => this.getMound(i / (count - 1), width));
            this.pile = this.full.map(height => height * this.fill);
        }
    }

    /**
     * Three soft humps on the panel, zero at the rounded corners.
     */
    getMound(t, width) {
        const scale = Math.min(1, width / 640) * 74;
        const hump = (at, spread, height) => height * Math.exp(-(((t - at) / spread) ** 2));
        const height = .2 + hump(.17, .14, .42) + hump(.46, .13, .56) + hump(.8, .15, .8);
        const edge = Math.min(1, Math.min(t, 1 - t) * width / 34);

        return scale * height * edge * (2 - edge) * (1 + .03 * Math.sin(t * 31));
    }

    getDune(t) {
        const hump = (at, spread, height) => height * Math.exp(-(((t - at) / spread) ** 2));

        return Math.min(this.H, 760) *
            (.022 + hump(.03, .17, .085) + hump(.38, .13, .045) + hump(.78, .16, .075) + hump(1.02, .1, .1));
    }

    createFlake(y) {
        return {
            x: Math.random() * this.W,
            y,
            z: Math.random() ** 1.6,
            vx: 0,
            vy: 0,
            s: Math.random() * 7,
            n: Math.floor(Math.random() * 8),
        };
    }

    /**
     * The top of the snow under x.
     */
    getSurface(x) {
        const {box} = this;

        if (box && x >= box.x && x <= box.x + box.w) {
            return box.y + 2 - (this.pile[Math.round((x - box.x) / STEP)] || 0);
        }

        return this.H - (this.dunes?.[Math.round(x / 8)] || 0) * this.getGrowth();
    }

    getGrowth() {
        return .45 + .55 * Math.min(1, this.time / 240);
    }

    /**
     * Take snow from the drift. Returns the amount.
     */
    dig(x, r, depth) {
        if (!this.box) {
            return 0;
        }

        const center = (x - this.box.x) / STEP;
        const n = r / STEP;
        let amount = 0;

        for (let i = Math.max(0, Math.ceil(center - n)); i < Math.min(this.pile.length, center + n); i++) {
            const cut = Math.min(this.pile[i], depth * (1 - ((i - center) / n) ** 2));

            this.pile[i] -= cut;
            amount += cut * STEP;
        }

        return amount;
    }

    spray(x, y, count, vx, vy, spread = 60) {
        for (let i = 0; i < count && this.crumbs.length < 700; i++) {
            this.crumbs.push({
                x,
                y,
                r: .7 + Math.random() ** 2 * 2.4,
                vx: vx * (.3 + Math.random() * .6) + (Math.random() - .5) * spread * 2,
                vy: vy * (.3 + Math.random() * .6) - Math.random() * spread * 1.6,
                t: 3,
            });
        }
    }

    // Pointer

    findBall(p) {
        return this.balls.findLast(o => Math.hypot(o.x - p.x, o.y - p.y) < o.r + 5);
    }

    isOnDrift(p) {
        const {box} = this;

        return !!box &&
            p.x >= box.x && p.x <= box.x + box.w &&
            p.y <= box.y && p.y > this.getSurface(p.x) - 4;
    }

    isControl(e) {
        return e.target instanceof Element && !!e.target.closest(CONTROLS);
    }

    move(e) {
        const p = {x: e.clientX, y: e.clientY, t: e.timeStamp};
        const q = this.pointer;

        this.pointer = p;

        if (!q || p.t - q.t > 200) {
            return;
        }

        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const dt = Math.max(4, p.t - q.t) / 1000;
        const length = Math.hypot(dx, dy);

        p.vx = .6 * dx / dt + .4 * (q.vx || 0);
        p.vy = .6 * dy / dt + .4 * (q.vy || 0);

        if (length > 1) {
            this.eddies.push({x: p.x, y: p.y, vx: dx * 2.4, vy: dy * 2.4, k: 1});
        }

        if (this.eddies.length > 60) {
            this.eddies.shift();
        }

        if (!this.drift) {
            return;
        }

        // A sweep through the drift cuts a groove and throws crumbs.
        if (!this.held && e.pointerType === 'mouse' && this.isOnDrift(p) && length > 1) {
            const amount = this.dig(p.x, 10, Math.min(5, length * .35));

            this.spray(p.x, this.getSurface(p.x), Math.min(14, Math.round(amount / 7)), p.vx * .35, p.vy * .3);
        }

        const over = !this.isControl(e) && (this.findBall(p) || this.isOnDrift(p));

        this.setCursor(this.held ? 'grabbing' : over ? 'grab' : '');
    }

    press(e) {
        if (e.button || this.isControl(e)) {
            return;
        }

        const p = {x: e.clientX, y: e.clientY, t: e.timeStamp};
        let ball = this.findBall(p);

        if (!ball && this.isOnDrift(p) && this.balls.length < MAX_BALLS) {
            this.dig(p.x, 14, 8);

            ball = {x: p.x, y: p.y, r: 6.5, vx: 0, vy: 0, a: 0, on: null, age: 0};
            this.balls.push(ball);
        }

        if (!ball) {
            return;
        }

        ball.on = null;
        this.held = ball;
        this.pointer = {...p, vx: 0, vy: 0};
    }

    release() {
        const ball = this.held;

        this.held = null;

        if (!ball) {
            return;
        }

        const moving = performance.now() - this.pointer.t < 80;
        const limit = v => Math.max(-900, Math.min(900, v || 0));

        ball.vx = moving ? limit(this.pointer.vx) * .7 : 0;
        ball.vy = moving ? limit(this.pointer.vy) * .7 : 0;

        this.setCursor('');
    }

    setCursor(cursor) {
        if (this.drift) {
            document.documentElement.style.cursor = cursor;
        }
    }

    // Snowballs

    /**
     * A ball and the balls on top of it.
     */
    getStack(base) {
        const stack = [base];

        for (let ball; (ball = this.balls.find(item => item.on === stack.at(-1)));) {
            stack.push(ball);
        }

        return stack;
    }

    removeBall(ball) {
        for (const item of this.balls) {
            if (item.on === ball) {
                item.on = null;
            }
        }

        this.balls = this.balls.filter(item => item !== ball);

        if (this.held === ball) {
            this.held = null;
            this.setCursor('');
        }
    }

    burst(ball) {
        this.spray(ball.x, ball.y, Math.round(ball.r * 3.2), ball.vx * .4, ball.vy * -.15, 110);
        this.removeBall(ball);
    }

    stepBalls(dt) {
        for (const ball of [...this.balls]) {
            ball.age += dt;

            if (!ball.on) {
                this.stepBall(ball, dt);
            }
        }

        for (const base of this.balls) {
            if (base.on) {
                continue;
            }

            const lean = base === this.held ? Math.max(-6, Math.min(6, (base.x - this.pointer.x) * .25)) : 0;

            this.getStack(base).forEach((ball, i, stack) => {
                if (!i) {
                    return;
                }

                const under = stack[i - 1];

                ball.x = under.x + (ball.dx || 0) + lean;
                ball.y = under.y - (under.r + ball.r) * .82;
            });
        }
    }

    stepBall(ball, dt) {
        const isHeld = ball === this.held;
        const x0 = ball.x;

        if (isHeld) {
            const k = 1 - Math.exp(-dt * 22);

            ball.x += (this.pointer.x - ball.x) * k;
            ball.y = Math.min(ball.y + (this.pointer.y - ball.y) * k, this.getSurface(ball.x) - ball.r * .8);
            ball.vx = ball.vy = 0;
        } else {
            ball.vy += 1100 * dt;
            ball.x += ball.vx * dt;
            ball.y += ball.vy * dt;
        }

        const ground = this.getSurface(ball.x) - ball.r * .82;

        if (ball.y >= ground - 1.5) {
            if (!isHeld && Math.hypot(ball.vx * .5, ball.vy) > 620) {
                this.burst(ball);

                return;
            }

            // A ball that falls beside the panel must not jump up through its side.
            if (isHeld || ball.y - ground <= 40) {
                ball.y = ground;
                ball.vy = 0;
            }

            this.roll(ball, ball.x - x0, dt);
        }

        if (!isHeld) {
            this.collide(ball);
        }

        if (ball.x < -40 || ball.x > this.W + 40 || ball.y > this.H + 60) {
            this.removeBall(ball);
        }
    }

    /**
     * A rolling ball takes snow and grows.
     */
    roll(ball, dx, dt) {
        ball.a += dx / ball.r;
        ball.vx *= Math.exp(-dt * 2.6);

        if (Math.abs(dx) > .2 && ball.r < MAX_BALL) {
            const amount = this.dig(ball.x, ball.r * .8, Math.min(1.2, Math.abs(dx) * .12));

            ball.r = Math.min(MAX_BALL, Math.sqrt(ball.r ** 2 + amount * .75));
        }
    }

    /**
     * On top of another ball: stick to it. Beside it: push away.
     */
    collide(ball) {
        const stack = this.getStack(ball);

        for (const other of this.balls) {
            if (other === this.held || stack.includes(other)) {
                continue;
            }

            const dx = ball.x - other.x;
            const distance = Math.hypot(dx, ball.y - other.y) || 1;
            const reach = (ball.r + other.r) * .86;

            if (distance >= reach) {
                continue;
            }

            const isFree = !this.balls.some(item => item.on === other);

            if (isFree && ball.y - other.y < -reach * .55) {
                ball.on = other;
                ball.dx = Math.max(-other.r * .2, Math.min(other.r * .2, dx * .4));
                ball.vx = ball.vy = 0;
                ball.age = 0;

                let base = other;

                while (base.on) {
                    base = base.on;
                }

                const tower = this.getStack(base);

                if (tower.length > 3) {
                    tower.forEach(item => this.burst(item));
                }
            } else if (!other.on) {
                const shift = (reach - distance) / 2 * Math.sign(dx || 1);

                ball.x += shift;
                other.x -= shift;
            }

            return;
        }
    }

    // Frames

    tick(now) {
        if (this.stopped) {
            return;
        }

        this.frame = requestAnimationFrame(this.tick);

        try {
            this.draw(now);
        } catch (e) {
            console.warn('Branding: the snow stopped.', e);

            this.destroy();
        }
    }

    draw(now) {
        const elapsed = now - this.last;

        // About 30 frames a second are enough in the CRM.
        if (!this.drift && elapsed < 30) {
            return;
        }

        this.last = now;

        if (!this.checkSpeed(elapsed)) {
            return;
        }

        const dt = Math.min(.05, elapsed / 1000);

        this.time += dt;

        this.drawFlakes(dt);

        if (!this.drift) {
            return;
        }

        this.f.clearRect(0, 0, this.W, this.H);
        this.drawSurface(this.b, this.dunes.map((h, i) => [i * 8, this.H - h * this.getGrowth()]), this.H);

        if (this.box) {
            this.growPile(dt);
        }

        this.stepBalls(dt);

        this.balls.forEach(ball => this.drawBall(ball));
        this.balls.filter(ball => !ball.on).forEach(ball => this.drawFace(this.getStack(ball)));

        if (this.box) {
            const {x, y} = this.box;

            this.drawSurface(this.f, this.pile.map((h, i) => [x + i * STEP, y + 2 - h]).slice(3, -3), null, 5);
        }

        this.drawCrumbs(dt);
    }

    /**
     * On a slow computer: half of the flakes, then no snow. Returns false if the snow stopped.
     */
    checkSpeed(elapsed) {
        // The tab was in the background.
        if (elapsed > 500) {
            return true;
        }

        const {slow} = this;

        slow.sum += elapsed;
        slow.count++;

        if (slow.count < SLOW_CHECK) {
            return true;
        }

        const isSlow = slow.sum / slow.count > SLOW_FRAME;

        slow.sum = slow.count = 0;

        // The theme can change after the start: the user theme loads after login.
        this.setLook();

        if (isSlow && this.density < 1) {
            this.destroy();

            return false;
        }

        if (isSlow) {
            this.density = .5;
        }

        this.setFlakes();

        return true;
    }

    growPile(dt) {
        const {pile, full} = this;
        const grow = 1 - Math.exp(-dt / 70);

        this.fill = Math.min(1, this.fill + dt / 180);

        for (let i = 0; i < pile.length; i++) {
            pile[i] += Math.max(0, full[i] * this.fill - pile[i]) * grow;
        }

        // Steep edges slump.
        for (let i = 1; i < pile.length - 1; i++) {
            const gap = (pile[i - 1] + pile[i + 1]) / 2 - pile[i];

            if (Math.abs(gap) > .25) {
                pile[i] += gap * .16;
            }
        }
    }

    drawFlakes(dt) {
        const {b, W, H, look, box, time} = this;

        b.clearRect(0, 0, W, H);

        for (const eddy of this.eddies) {
            eddy.k *= Math.exp(-dt * 1.9);
            eddy.x += eddy.vx * dt * .5;
            eddy.y += eddy.vy * dt * .5;
        }

        this.eddies = this.eddies.filter(eddy => eddy.k > .04);

        for (const o of this.flakes) {
            const x = o.x + Math.sin(time * (.3 + o.s * .04) + o.s) * (7 + o.z * 12);

            this.blow(o, x, dt);

            o.x = (o.x + o.vx * dt + W) % W;
            o.y = Math.max(-20, o.y + ((15 + o.z * 20) * look.speed + o.vy) * dt);

            const isCovered = box &&
                x > box.x && x < box.x + box.w &&
                o.y > this.getSurface(x) && o.y < box.y + box.h;

            if (o.y > H + 4 || isCovered) {
                Object.assign(o, this.createFlake(-4));

                continue;
            }

            const size = (.92 + o.z * .63) * look.size * 3.2;
            const angle = time * (o.s - 3.5) * .2;

            b.save();
            b.globalAlpha = Math.max(0, (look.far + o.z * (look.near - look.far)) * Math.min(1, (o.y + 4) / 40));
            b.translate(x, o.y);
            b.rotate(angle);
            b.drawImage(this.sprites[o.n], -size / 2, -size / 2, size, size);
            b.restore();
        }
    }

    /**
     * Move a flake with the air: drag plus a swirl around the path of the pointer.
     */
    blow(o, x, dt) {
        let wx = 0;
        let wy = 0;

        for (const eddy of this.eddies) {
            const dx = x - eddy.x;
            const dy = o.y - eddy.y;
            const d2 = dx * dx + dy * dy;

            if (d2 > 14400) {
                continue;
            }

            const k = eddy.k * Math.exp(-d2 / 3200);
            const curl = (eddy.vx * dy - eddy.vy * dx) / 55;

            wx += k * (eddy.vx + curl * dy / 40);
            wy += k * (eddy.vy - curl * dx / 40);
        }

        const rate = Math.min(1, (3.5 + o.z * 2.5) * dt);
        const limit = v => Math.max(-260, Math.min(260, v));

        o.vx += (limit(wx) - o.vx) * rate;
        o.vy += (limit(wy) - o.vy) * rate;
    }

    /**
     * Draw snow under a line of points. With a floor: down to it. Without: an uneven lip over the panel edge.
     */
    drawSurface(g, points, floor, lip = 0) {
        if (points.length < 2) {
            return;
        }

        const {look} = this;
        const x0 = points[0][0];
        const x1 = points.at(-1)[0];
        const base = floor ?? this.box.y + 1;

        const trace = depth => {
            g.beginPath();

            points.forEach(([x, y]) => g.lineTo(x, depth ? Math.min(base + 1, y + 3 + (base - y) * depth) : y));

            if (floor !== null) {
                g.lineTo(x1, floor);
                g.lineTo(x0, floor);
            } else {
                for (let x = x1; x >= x0; x -= 4) {
                    const edge = Math.min(1, Math.min(x - x0, x1 - x) / 24);

                    g.lineTo(x, base + edge * lip * (.55 + .3 * Math.sin(x / 17) + .15 * Math.sin(x / 7)));
                }
            }

            g.closePath();
        };

        trace(0);
        g.fillStyle = look.body;
        g.fill();
        g.strokeStyle = `rgba(${look.dot},.35)`;
        g.lineWidth = 1;
        g.stroke();

        g.fillStyle = this.grain;
        g.globalAlpha = .5;

        for (const depth of [.22, .5, .75]) {
            trace(depth);
            g.fill();
        }

        g.globalAlpha = 1;
    }

    drawBall(ball) {
        const {f, look} = this;

        const trace = () => {
            f.beginPath();

            for (let a = 0; a < 6.28; a += .2) {
                const r = ball.r * (1 + .025 * Math.sin(3 * (a - ball.a)) + .015 * Math.sin(5 * (a - ball.a) + 1));

                f.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }

            f.closePath();
        };

        f.save();
        f.translate(ball.x, ball.y);

        trace();
        f.fillStyle = look.body;
        f.fill();
        f.strokeStyle = `rgba(${look.dot},.6)`;
        f.lineWidth = 1;
        f.stroke();
        f.clip();

        // Light from the upper left, shade at the lower right.
        f.fillStyle = this.grain;

        for (const k of [.25, .6]) {
            f.beginPath();
            f.rect(-40, -40, 80, 80);
            f.arc(-ball.r * k, -ball.r * k, ball.r, 0, 7, true);
            f.fill();
        }

        f.restore();
    }

    /**
     * Two balls make a snowman, three also get a scarf. The face looks at the pointer.
     */
    drawFace(stack) {
        if (stack.length < 2 || stack[0].r < 9) {
            return;
        }

        const {f} = this;
        const head = stack.at(-1);
        const body = stack.at(-2);
        const scale = head.r / 10 * Math.min(1, head.age * 4);
        const turn = this.pointer ? Math.max(-1, Math.min(1, (this.pointer.x - head.x) / 160)) : 0;
        const side = turn < 0 ? -1 : 1;

        f.save();
        f.translate(head.x + turn * head.r * .3, head.y);
        f.scale(scale, scale);

        f.fillStyle = '#3b3f45';

        for (const x of [-3, 3]) {
            f.beginPath();
            f.arc(x, -2.2, 1.1, 0, 7);
            f.fill();
        }

        f.fillStyle = '#e58a3c';
        f.beginPath();
        f.moveTo(0, -.8);
        f.lineTo(side * (4 + 4 * Math.abs(turn)), .9);
        f.lineTo(0, 1.9);
        f.fill();
        f.restore();

        f.strokeStyle = '#7a5a42';
        f.lineWidth = 1.4;
        f.lineCap = 'round';

        const wave = Math.sin(Math.min(head.age, 2.4) * 9) * 4;

        for (const s of [-1, 1]) {
            const x = body.x + s * body.r * .85;
            const y = body.y - body.r * .2;
            const handX = x + s * body.r * .9;
            const handY = y - body.r * .55 + (s > 0 ? wave : 0);

            f.beginPath();
            f.moveTo(x, y);
            f.lineTo(handX, handY);
            f.moveTo(x + (handX - x) * .65, y + (handY - y) * .65);
            f.lineTo(handX - s, handY - 5);
            f.stroke();
        }

        if (stack.length > 2) {
            const y = head.y + head.r * .82;
            const half = head.r * .86;

            f.fillStyle = '#c8553d';
            f.beginPath();
            f.roundRect(head.x - half, y - 2.6, half * 2, 5.2, 2.6);
            f.fill();
            f.beginPath();
            f.roundRect(head.x + half * .25, y, 5, head.r * .95, 2);
            f.fill();
        }
    }

    drawCrumbs(dt) {
        const {f, look} = this;

        f.fillStyle = look.body;
        f.strokeStyle = `rgba(${look.dot},.5)`;
        f.lineWidth = .6;

        this.crumbs = this.crumbs.filter(o => {
            o.vy += (780 - o.vy * 1.6) * dt;
            o.vx -= o.vx * 1.6 * dt;
            o.x += o.vx * dt;
            o.y += o.vy * dt;
            o.t -= dt;

            const surface = this.getSurface(o.x);

            if (o.vy > 0 && o.y > surface && o.y < surface + 24) {
                if (this.box && surface < this.box.y + 3) {
                    this.heap(o.x, o.r);
                }

                return false;
            }

            f.beginPath();
            f.arc(o.x, o.y, o.r, 0, 7);
            f.fill();
            f.stroke();

            return o.t > 0 && o.y < this.H + 10;
        });
    }

    /**
     * A crumb falls back on the drift.
     */
    heap(x, r) {
        const center = (x - this.box.x) / STEP;

        for (let i = Math.max(4, Math.ceil(center - 4)); i <= Math.min(this.pile.length - 5, center + 4); i++) {
            this.pile[i] += r * .12 * (1 - Math.abs(i - center) / 5);
        }
    }
}

/**
 * @param {HTMLCanvasElement} canvas
 * @return {CanvasRenderingContext2D}
 */
function getContext(canvas) {
    const context = canvas.getContext('2d');

    if (!context) {
        throw new Error('The canvas is not available.');
    }

    return context;
}

/**
 * Is the page background dark? By the real color, because an automatic theme has no fixed value.
 *
 * @return {boolean}
 */
function isPageDark() {
    for (const element of [document.body, document.documentElement]) {
        const [r, g, b, alpha = 1] = (getComputedStyle(element).backgroundColor.match(/[\d.]+/g) || []).map(Number);

        if (b !== undefined && alpha > 0) {
            return .299 * r + .587 * g + .114 * b < 128;
        }
    }

    return false;
}
