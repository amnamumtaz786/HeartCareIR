package com.heartcareir;

import org.apache.lucene.analysis.standard.StandardAnalyzer;
import org.apache.lucene.document.Document;
import org.apache.lucene.index.DirectoryReader;
import org.apache.lucene.queryparser.classic.QueryParser;
import org.apache.lucene.search.IndexSearcher;
import org.apache.lucene.search.Query;
import org.apache.lucene.search.ScoreDoc;
import org.apache.lucene.search.TopDocs;
import org.apache.lucene.store.FSDirectory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@SpringBootApplication
@RestController
@CrossOrigin(origins = "*")
public class SearchApiController {

    private final String indexPath = "index";

    public static void main(String[] args) {
        SpringApplication.run(SearchApiController.class, args);
    }

    @GetMapping("/api/search")
    public List<Map<String, String>> search(@RequestParam(value = "q", defaultValue = "") String queryString) {
        List<Map<String, String>> results = new ArrayList<>();

        if (queryString.isEmpty()) {
            return results;
        }

        try (FSDirectory directory = FSDirectory.open(Paths.get(indexPath));
             DirectoryReader reader = DirectoryReader.open(directory)) {

            IndexSearcher searcher = new IndexSearcher(reader);
            StandardAnalyzer analyzer = new StandardAnalyzer();

            QueryParser parser = new QueryParser("contents", analyzer);
            Query query = parser.parse(queryString);

            TopDocs topDocs = searcher.search(query, 10);
            ScoreDoc[] hits = topDocs.scoreDocs;

            for (ScoreDoc hit : hits) {
                Document doc = searcher.storedFields().document(hit.doc);

                Map<String, String> resultDoc = new HashMap<>();
                resultDoc.put("docId", doc.get("docId"));
                resultDoc.put("title", doc.get("title"));
                resultDoc.put("source", doc.get("source"));
                resultDoc.put("type", doc.get("type"));
                resultDoc.put("year", doc.get("year"));
                resultDoc.put("path", doc.get("path"));
                resultDoc.put("score", String.valueOf(hit.score));

                results.add(resultDoc);
            }

        } catch (Exception e) {
            e.printStackTrace();
        }

        return results;
    }
}