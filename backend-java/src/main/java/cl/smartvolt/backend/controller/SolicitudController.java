package cl.smartvolt.backend.controller;

import cl.smartvolt.backend.model.Solicitud;
import cl.smartvolt.backend.service.SolicitudService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class SolicitudController {

    @Autowired
    private SolicitudService solicitudService;

    @GetMapping("/solicitudes")
    public ResponseEntity<List<Solicitud>> listarSolicitudes(
            @RequestParam(required = false) String siteId,
            @RequestParam(required = false) String workerId) {
        return ResponseEntity.ok(solicitudService.listarSolicitudes(siteId, workerId));
    }

    @PostMapping("/solicitudes")
    public ResponseEntity<Solicitud> crearSolicitud(@RequestBody Solicitud solicitud) {
        return ResponseEntity.ok(solicitudService.guardarSolicitud(solicitud));
    }

    @PatchMapping("/solicitudes/{id}")
    public ResponseEntity<Solicitud> actualizarSolicitud(@PathVariable String id, @RequestBody Map<String, String> body) {
        String estado = body.get("estado");
        String nota = body.get("notaCapataz");
        return solicitudService.actualizarEstado(id, estado, nota)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
