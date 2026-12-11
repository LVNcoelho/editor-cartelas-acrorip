const express = require('express');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// Garante que a pasta de saída existe localmente
const EXPORT_DIR = path.join(__dirname, 'exports');
if (!fs.existsSync(EXPORT_DIR)) {
  fs.mkdirSync(EXPORT_DIR);
}

// Limite de 50mb para imagens em alta resolução antes das rotas
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Converte milímetros para pixels a 300 DPI
const mmToPx = (mm, dpi = 300) => Math.round((mm * dpi) / 25.4);

// Remove acentos e caracteres problemáticos no nome do arquivo
const sanitizeFilename = (name) => {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
};

app.post('/api/exportar', async (req, res) => {
  try {
    const { imageBase64, nomeArquivo, larguraMm, alturaMm } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ erro: 'Nenhuma imagem recebida.' });
    }

    const base64Data = imageBase64.replace(/^data:image\/png;base64,/, '');
    const imgBuffer = Buffer.from(base64Data, 'base64');

    const larguraPx = mmToPx(larguraMm || 210); // Padrão A4: 210 mm
    const alturaPx = mmToPx(alturaMm || 297);   // Padrão A4: 297 mm

    const baseName = sanitizeFilename(nomeArquivo || `cartela_${Date.now()}`) || `cartela_${Date.now()}`;
    const nomeLimpo = `${baseName}.png`;
    const caminhoFinal = path.join(EXPORT_DIR, nomeLimpo);

    await sharp(imgBuffer)
      .resize(larguraPx, alturaPx, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .withMetadata({ density: 300 })
      .png({ compressionLevel: 6, adaptiveFiltering: true })
      .toFile(caminhoFinal);

    res.json({
      sucesso: true,
      arquivo: nomeLimpo,
      caminho: caminhoFinal,
      dimensoesPx: `${larguraPx}x${alturaPx}px (300 DPI)`
    });
  } catch (err) {
    console.error('Erro ao exportar PNG:', err);
    res.status(500).json({ erro: 'Falha ao processar imagem.' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  console.log(`Arquivos exportados em: ${EXPORT_DIR}`);
});
