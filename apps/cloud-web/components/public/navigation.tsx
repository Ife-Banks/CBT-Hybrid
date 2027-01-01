'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, GraduationCap, Menu, Pause, Play, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PRODUCT_NAME } from '@/lib/site-config';
const links = [
  { href: '/features', label: 'Features' },
  { href: '/how-it-works', label: 'How it works' },
  { href: '/use-cases', label: 'Who it’s for' },
  { href: '/#questions', label: 'FAQs' },
];
export function PublicNavigation() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [paused, setPaused] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && open) {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open]);
  useEffect(() => {
    const onScroll = () => {
      const compact = window.scrollY > 80;
      setScrolled(compact);
      document.documentElement.classList.toggle('nav-compact', compact);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.documentElement.classList.remove('nav-compact');
    };
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('motion-paused', paused);
  }, [paused]);
  return (
    <>
    <header className={`public-header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="public-container public-nav">
        <Link className="public-brand" href="/" aria-label={`${PRODUCT_NAME} home`}>
          <span>
            <GraduationCap size={22} />
          </span>
          {PRODUCT_NAME}
        </Link>
        <Button
          ref={toggle}
          className="public-menu-toggle"
          size="icon"
          variant="ghost"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="public-links"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </Button>
        <nav
          id="public-links"
          aria-label="Main navigation"
          className={`public-links ${open ? 'is-open' : ''}`}
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={path === link.href ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <Button asChild>
            <Link href="/#workspaces" onClick={() => setOpen(false)}>
              Choose a workspace <ArrowUpRight size={16} />
            </Link>
          </Button>
        </nav>
      </div>
    </header>
    <button
      type="button"
      className="motion-pause"
      aria-label={paused ? 'Play animations' : 'Pause animations'}
      aria-pressed={paused}
      title={paused ? 'Play animations' : 'Pause animations'}
      onClick={() => setPaused((value) => !value)}
    >
      {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
      <span>{paused ? 'Play animations' : 'Pause animations'}</span>
    </button>
    </>
  );
}
