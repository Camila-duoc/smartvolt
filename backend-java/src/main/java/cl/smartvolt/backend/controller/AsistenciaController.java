package cl.smartvolt.backend.controller;

import cl.smartvolt.backend.model.Asistencia;
import cl.smartvolt.backend.service.AsistenciaService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class AsistenciaController {

    @Autowired
    private AsistenciaService asistenciaService;

    @GetMapping("/asistencias")
    public ResponseEntity<List<Asistencia>> listarAsistencias(
            @RequestParam(required = false) String siteId,
            @RequestParam(required = false) String workerId) {
        return ResponseEntity.ok(asistenciaService.listarAsistencias(siteId, workerId));
    }

    @PostMapping("/asistencias")
    public ResponseEntity<Asistencia> crearAsistencia(@RequestBody Asistencia asistencia) {
        return ResponseEntity.ok(asistenciaService.guardarAsistencia(asistencia));
    }

    @PostMapping("/v1/marcas/lote")
    public ResponseEntity<Map<String, Object>> enviarLote(@RequestBody Map<String, Object> body) {
        // Recibe marcas offline en lote
        return ResponseEntity.ok(Map.of(
                "sincronizados", true,
                "mensaje", "Lote recibido exitosamente en backend Java"
        ));
    }
}
