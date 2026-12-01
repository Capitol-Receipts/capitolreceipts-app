export const NAVINIT: { party?: string; msort?: string; ncat?: string; hk?: string; bmode?: string } = {};
export const takeInit = <K extends keyof typeof NAVINIT>(k: K, d: string) => { const v = NAVINIT[k]; return (v ?? d) as string; };
