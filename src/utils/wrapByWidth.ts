export function wrapByWidth(text: string, width: number): string[] {
    const chars = [...text];
    return new Array(Math.ceil(chars.length / width))
        .fill("")
        .map((_, index) => chars.slice(index * width, (index + 1) * width).join(""));
}
