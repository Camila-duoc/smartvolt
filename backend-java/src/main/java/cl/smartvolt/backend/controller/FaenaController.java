package cl.smartvolt.backend.controller;

import cl.smartvolt.backend.model.Faena;
import cl.smartvolt.backend.service.FaenaService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class FaenaController {

    @Autowired
    private FaenaService faenaService;

    @GetMapping("/faenas/{siteId}")
    public ResponseEntity<Faena> obtenerFaena(@PathVariable String siteId) {
        return faenaService.obtenerFaena(siteId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/faenas/{siteId}")
    public ResponseEntity<Faena> guardarFaena(@PathVariable String siteId, @RequestBody Faena faena) {
        faena.setSiteId(siteId);
        return ResponseEntity.ok(faenaService.guardarFaena(faena));
    }

    @GetMapping("/v1/sincronizacion/configuracion")
    public ResponseEntity<Map<String, Object>> configuracion(@RequestParam(required = false) Long desde) {
        List<Faena> faenas = faenaService.listarFaenas();
        return ResponseEntity.ok(Map.of(
                "faenas", faenas,
                "versionPerimetro", System.currentTimeMillis()
        ));
    }
}
