// Three ready-made study sheets so anyone (including judges) can play in one click.
// Each has a simulated classmate whose write-up has 4 true claims, 1 genuine misconception
// and 1 hidden bluff, plus a sample answer for the player that works with no AI at all.

export interface DemoPack {
  id: string;
  title: string;
  subject: string;
  notes: string;
  friend: { name: string; claims: string[]; bluffIndex: number; misconceptionIndex: number };
  sample: { claims: string[]; bluffIndex: number };
}

export const DEMO_PACKS: DemoPack[] = [
  {
    id: "virtual-memory",
    title: "OS: Virtual memory and paging",
    subject: "Computer science",
    notes: `Virtual memory lets each process use its own large, private address space, even if physical RAM is smaller. The operating system and the memory management unit (MMU) translate virtual addresses into physical addresses.

Memory is divided into fixed-size blocks. Virtual memory is split into pages and physical memory into frames of the same size, commonly 4 KB. A virtual address is split into a page number and an offset. The page number is looked up in the process's page table to find the frame number; the offset stays the same.

Each page table entry holds the frame number plus control bits: a valid (present) bit, a dirty bit that records whether the page has been written to, and protection bits such as read-only.

Because looking up the page table in memory for every access is slow, the MMU caches recent translations in the translation lookaside buffer (TLB). A TLB hit gives the frame number immediately; a TLB miss requires a page table walk.

If a process accesses a page whose valid bit is not set, the hardware raises a page fault. The operating system then finds the page on disk (in swap space), chooses a free frame or evicts a victim page, loads the page, updates the page table and restarts the instruction. A dirty victim page must be written back to disk before its frame is reused; a clean page can simply be discarded.

Demand paging means pages are loaded only when they are first accessed, not when the program starts.

Page replacement algorithms decide which page to evict. FIFO evicts the oldest loaded page and can suffer from Belady's anomaly, where adding more frames increases the number of page faults. LRU evicts the page that has not been used for the longest time and approximates the optimal algorithm. The optimal algorithm evicts the page that will not be used for the longest time in the future; it cannot be implemented in practice but is used as a benchmark. The clock algorithm approximates LRU using a reference bit.

Thrashing happens when processes do not have enough frames to hold their working set, the set of pages they are actively using. The system spends more time swapping pages than doing useful work, and CPU utilisation drops. Reducing the number of running processes or giving each process enough frames for its working set prevents thrashing.

Paging avoids external fragmentation because any free frame can hold any page, but it can cause internal fragmentation in the last page of a process.`,
    friend: {
      name: "Sam",
      claims: [
        "Virtual memory is split into pages and physical memory into frames of the same size.",
        "The TLB caches recent address translations so most lookups don't need the page table.",
        "A page fault happens when a process accesses a page that isn't currently in memory.",
        "LRU evicts the page that hasn't been used for the longest time.",
        "Paging causes external fragmentation because frames end up scattered across memory.",
        "The dirty bit is set whenever a page is read, so the OS knows it was recently used.",
      ],
      misconceptionIndex: 4,
      bluffIndex: 5,
    },
    sample: {
      claims: [
        "Virtual memory gives each process its own private address space that can be bigger than RAM.",
        "The MMU translates virtual addresses into physical addresses.",
        "A virtual address is split into a page number and an offset.",
        "The TLB is a cache of recent page table translations.",
        "On a page fault the OS loads the page from disk and restarts the instruction.",
        "FIFO page replacement can suffer from Belady's anomaly.",
        "The optimal algorithm evicts the page that was used most recently.",
        "Thrashing happens when the TLB is too small, so every lookup has to go to disk.",
      ],
      bluffIndex: 7,
    },
  },
  {
    id: "cellular-respiration",
    title: "Biology: Cellular respiration",
    subject: "Biology",
    notes: `Cellular respiration releases energy from glucose to make ATP, the cell's energy currency. Aerobic respiration uses oxygen; the overall equation is glucose plus oxygen gives carbon dioxide plus water, releasing energy.

Stage 1: Glycolysis takes place in the cytoplasm and does not need oxygen. One glucose molecule (6 carbons) is split into two pyruvate molecules (3 carbons each). It uses 2 ATP and produces 4 ATP, a net gain of 2 ATP, and also produces 2 NADH.

Stage 2: The link reaction happens in the mitochondrial matrix. Each pyruvate is converted into acetyl coenzyme A, releasing one carbon dioxide and producing NADH.

Stage 3: The Krebs cycle (citric acid cycle) also takes place in the mitochondrial matrix. Acetyl CoA combines with a four-carbon molecule to form citrate. Each turn of the cycle releases two carbon dioxide molecules and produces 3 NADH, 1 FADH2 and 1 ATP. The cycle turns twice per glucose.

Stage 4: Oxidative phosphorylation happens on the inner mitochondrial membrane, which is folded into cristae to increase its surface area. NADH and FADH2 donate electrons to the electron transport chain. As electrons pass along the chain, energy is used to pump hydrogen ions into the intermembrane space, creating a concentration gradient. Hydrogen ions flow back through ATP synthase, which makes ATP; this is called chemiosmosis. Oxygen is the final electron acceptor and combines with electrons and hydrogen ions to form water. This stage produces most of the ATP, about 28 to 34 per glucose, giving a total of roughly 30 to 38 ATP.

Without oxygen, the electron transport chain stops. Cells then rely on anaerobic respiration, which only uses glycolysis. In animals, pyruvate is converted into lactate; in yeast it becomes ethanol and carbon dioxide (fermentation). This regenerates NAD+ so glycolysis can continue, but only 2 ATP are made per glucose. Lactate build-up in muscles leads to an oxygen debt that is repaid after exercise.

Mitochondria are found in large numbers in cells that need a lot of energy, such as muscle cells and sperm cells.`,
    friend: {
      name: "Mia",
      claims: [
        "Glycolysis happens in the cytoplasm and doesn't need oxygen.",
        "Glycolysis splits one glucose into two pyruvate molecules.",
        "The Krebs cycle takes place in the mitochondrial matrix.",
        "Oxygen is the final electron acceptor and ends up forming water.",
        "Anaerobic respiration in animals produces ethanol and carbon dioxide.",
        "ATP synthase is powered by sodium ions flowing back into the matrix.",
      ],
      misconceptionIndex: 4,
      bluffIndex: 5,
    },
    sample: {
      claims: [
        "Respiration releases energy from glucose to make ATP.",
        "Glycolysis happens in the cytoplasm and makes a net gain of 2 ATP.",
        "The link reaction turns pyruvate into acetyl CoA.",
        "The Krebs cycle happens in the cristae of the mitochondria.",
        "The electron transport chain pumps hydrogen ions to build up a gradient.",
        "Oxygen is the final electron acceptor.",
        "Aerobic respiration makes about 100 ATP per glucose.",
      ],
      bluffIndex: 6,
    },
  },
  {
    id: "limits-continuity",
    title: "Calculus: Limits and continuity",
    subject: "Maths",
    notes: `The limit of f(x) as x approaches a is the value that f(x) gets closer and closer to as x gets closer to a. The limit does not depend on the value of f at a itself; f(a) may even be undefined.

A two-sided limit exists only if the left-hand limit and the right-hand limit both exist and are equal. If they are different, as with a jump, the limit does not exist.

Limit laws let us split limits: the limit of a sum is the sum of the limits, and the limit of a product is the product of the limits, provided each limit exists. For a quotient, the limit of the denominator must not be zero.

When direct substitution gives the indeterminate form 0/0, the limit may still exist. We can factor and cancel, multiply by a conjugate, or use L'Hôpital's rule, which says that the limit of f(x)/g(x) equals the limit of f'(x)/g'(x) when the original limit is of the form 0/0 or infinity/infinity.

The squeeze theorem says that if g(x) ≤ f(x) ≤ h(x) near a, and the limits of g and h at a are both L, then the limit of f at a is also L. It is used to show that the limit of sin(x)/x as x approaches 0 equals 1.

A function f is continuous at a point a if three conditions hold: f(a) is defined, the limit of f(x) as x approaches a exists, and the limit equals f(a). Polynomials are continuous everywhere, and rational functions are continuous wherever their denominator is not zero.

There are three main types of discontinuity. A removable discontinuity is a hole, where the limit exists but is not equal to f(a) or f(a) is undefined. A jump discontinuity happens when the left and right limits exist but are different. An infinite discontinuity happens at a vertical asymptote, where the function grows without bound.

The Intermediate Value Theorem states that if f is continuous on the closed interval [a, b] and N is any number between f(a) and f(b), then there is at least one c in (a, b) with f(c) = N. It is often used to show that an equation has a root.

The Extreme Value Theorem states that a function continuous on a closed interval [a, b] attains both a maximum and a minimum value on that interval.

Differentiability implies continuity: if f is differentiable at a, it is continuous at a. The converse is false; for example, |x| is continuous at 0 but not differentiable there.`,
    friend: {
      name: "Leo",
      claims: [
        "A two-sided limit exists only if the left and right limits exist and are equal.",
        "The limit as x approaches a doesn't depend on the value of f(a).",
        "The squeeze theorem is used to show that sin(x)/x approaches 1 as x approaches 0.",
        "A jump discontinuity is where the left and right limits exist but are different.",
        "If a function is continuous at a point, it must be differentiable there.",
        "The Intermediate Value Theorem guarantees a maximum and a minimum on a closed interval.",
      ],
      misconceptionIndex: 4,
      bluffIndex: 5,
    },
    sample: {
      claims: [
        "A limit is the value f(x) approaches as x gets closer to a.",
        "The left and right limits must be equal for the limit to exist.",
        "If you get 0/0 you can factor and cancel or use L'Hôpital's rule.",
        "A function is continuous at a if f(a) is defined, the limit exists and they are equal.",
        "A removable discontinuity happens at a vertical asymptote.",
        "Polynomials are continuous everywhere.",
        "The Extreme Value Theorem also works on open intervals.",
      ],
      bluffIndex: 6,
    },
  },
];

export function friendSubmission(pack: DemoPack) {
  return {
    name: pack.friend.name,
    claims: pack.friend.claims.map((text, i) => ({ id: `P2_S${i + 1}`, text, isBluff: i === pack.friend.bluffIndex })),
  };
}

export function sampleSubmission(pack: DemoPack, name = "You") {
  return {
    name,
    claims: pack.sample.claims.map((text, i) => ({ id: `P1_S${i + 1}`, text, isBluff: i === pack.sample.bluffIndex })),
  };
}
