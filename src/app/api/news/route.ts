import { NextResponse } from "next/server";
import Parser from "rss-parser";

const parser = new Parser();

const FEEDS_CONFIG = [
  { source: "G1 Economia", url: "https://g1.globo.com/rss/g1/economia/", tag: "MACRO" },
  { source: "InfoMoney", url: "https://www.infomoney.com.br/feed/", tag: "INVESTIMENTOS" },
  { source: "Investing.com - Ações", url: "https://br.investing.com/rss/news_25.rss", tag: "AÇÕES" },
  { source: "Investing.com - Cripto", url: "https://br.investing.com/rss/news_477.rss", tag: "CRIPTO" },
  { source: "Investing.com - Geral", url: "https://br.investing.com/rss/news.rss", tag: "MERCADO" }
];

export async function GET() {
  try {
    const promises = FEEDS_CONFIG.map(async (config) => {
      try {
        const feed = await parser.parseURL(config.url);
        
        return feed.items.map((item) => {

          const htmlContent = item.content || (item as any)["content:encoded"] || item.contentSnippet || "";
          
          const imgRegex = /<img[^>]+src="([^">]+)"/;
          const match = htmlContent.match(imgRegex);
          
          const mediaContent = (item as any).enclosure?.url || (item as any).mediaContent?.url;
          const fallbackImage = "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=800&auto=format&fit=crop";
          
          const rawDate = item.pubDate ? new Date(item.pubDate) : new Date();

          return {
            title: item.title || "Sem título",
            excerpt: item.contentSnippet?.slice(0, 150) || "Clique para ler os detalhes da matéria completa.",
            content: item.contentSnippet || "Conteúdo indisponível no momento.",
            image: match ? match[1] : (mediaContent || fallbackImage),
            time: item.pubDate 
              ? rawDate.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) 
              : "Agora",
            rawDate,
            readTime: "3 min",
            source: config.source,
            url: item.link || config.url,
            tag: config.tag,
            sentiment: "neutral" 
          };
        });
      } catch (feedError) {
        console.error(`Erro ao buscar feed da fonte [${config.source}]:`, feedError);
        return [];
      }
    });

    const resolvedFeeds = await Promise.all(promises);

    const unifedAndSortedNews = resolvedFeeds
      .flat()
      .sort((a, b) => b.rawDate.getTime() - a.rawDate.getTime())
      .map((newsItem, index) => {
        const { rawDate, ...cleanItem } = newsItem;
        return {
          _id: index + 1,
          ...cleanItem
        };
      });

    return NextResponse.json(unifedAndSortedNews.slice(0, 30));

  } catch (error: any) {
    console.error("Erro fatal ao sincronizar feeds RSS agregados:", error);
    return NextResponse.json(
      { error: "Falha ao sincronizar notícias combinadas com o servidor." },
      { status: 500 }
    );
  }
}