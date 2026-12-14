import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import BadgeCase from '../../src/app/components/BadgeCase';
import { badges } from '../../src/app/data/badges';

describe('BadgeCase', () => {
    it('uses normal PNG artwork for every badge', () => {
        render(<BadgeCase />);

        for (const badge of badges) {
            expect(badge.image).toMatch(/^\/badges\/.+\.png$/);
            const image = screen.getByAltText(`${badge.organisation} logo`);
            expect(decodeURIComponent(image.getAttribute('src') ?? '')).toContain(badge.image);
            expect(image).toHaveClass('object-contain');
        }
    });
});
