#!/usr/bin/env python3
"""Convert the SchoolHub book ZIP into PDF locally. No network; no upload.
Requires LibreOffice + pypdf (Ubuntu: apt install libreoffice python3-pypdf).
Run: python3 scripts/export-book-pdf.py /path/to/SchoolHub_book.zip
"""
import argparse, os, re, shutil, subprocess, tempfile
from pathlib import Path
from zipfile import ZipFile
from pypdf import PdfReader, PdfWriter

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('archive',type=Path);p.add_argument('--output',type=Path);p.add_argument('--soffice',default=None);a=p.parse_args()
    source=a.archive.resolve(); output=(a.output or source.with_suffix('.pdf')).resolve()
    if output.exists(): raise SystemExit(f'Output exists: {output}; choose another name.')
    soffice=a.soffice or shutil.which('libreoffice') or shutil.which('soffice')
    if not soffice and os.name=='nt':
        candidate=Path(os.environ.get('ProgramFiles','C:/Program Files'))/'LibreOffice/program/soffice.exe'
        if candidate.is_file():soffice=str(candidate)
    if not soffice:raise SystemExit('Install LibreOffice first (or specify --soffice).')
    with tempfile.TemporaryDirectory(prefix='schoolhub-book-') as temp:
        d=Path(temp); docs=d/'docs';docs.mkdir();pdfs=d/'pdfs';pdfs.mkdir();profile=(d/'profile').as_uri()
        with ZipFile(source) as z:
            names=[n for n in z.namelist() if re.fullmatch(r'(?:01_cover\.docx|02_schedule\.xlsx|03_assessment_\d+\.xlsx|04_photos\.docx)',n)]
            if len(names)!=len(set(names)) or not {'01_cover.docx','02_schedule.xlsx','04_photos.docx'}.issubset(names) or not any(n.startswith('03_') for n in names):raise SystemExit('Invalid SchoolHub book archive.')
            if len(names)>200:raise SystemExit('Too many files.')
            for n in names:
                if z.getinfo(n).file_size>20*1024*1024:raise SystemExit('Unexpected file size.')
                (docs/n).write_bytes(z.read(n))
        writer=PdfWriter()
        for n in sorted(names):
            cmd=[soffice,'-env:UserInstallation='+profile,'--headless','--convert-to','pdf','--outdir',str(pdfs),str(docs/n)]
            r=subprocess.run(cmd,capture_output=True,text=True,timeout=120)
            result=pdfs/(Path(n).stem+'.pdf')
            if r.returncode or not result.exists():raise SystemExit(f'Conversion failed: {n}\n{r.stderr}')
            pdf=PdfReader(result)
            if len(pdf.pages)!=1:raise SystemExit(f'{n} produced {len(pdf.pages)} pages, expected 1. Check text length, fonts and print area before exporting again.')
            writer.append(pdf)
            print(n,'→',len(pdf.pages),'page')
        writer.add_metadata({'/Title':'SchoolHub activity book'})
        with output.open('xb') as f:writer.write(f)
    print('Created:',output)
if __name__=='__main__':main()
